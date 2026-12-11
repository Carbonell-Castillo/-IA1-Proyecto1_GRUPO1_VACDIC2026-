"""Servicio transaccional y validación por campo para administración del catálogo farmacéutico (#27)."""

from copy import deepcopy
from typing import Any

from fastapi import status as http_status
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session as OrmSession

from app.models import Medication
from app.schemas.admin_medications import (
    AdminMedicationCounts,
    AdminMedicationDetailResponse,
    AdminMedicationListResponse,
    AdminMedicationSummaryItem,
    AdminMedicationWritePayload,
)
from app.services.case_admin import AdminPrologSyncError, CaseAdminError
from app.services.medication_loader import (
    build_medication_dosis_json,
    build_medication_fuente_json,
)
from app.services.prolog_engine import prolog_engine
from app.services.prolog_facts import (
    build_medication_prolog_clauses,
    extract_medication_metadata,
)


def _humanize_med_error(err: dict[str, Any]) -> str:
    err_type = str(err.get("type", ""))
    raw_msg = str(err.get("msg", "Valor inválido."))
    if raw_msg.startswith("Value error, "):
        return raw_msg[len("Value error, ") :]
    if err_type == "string_pattern_mismatch":
        return "Debe usar minúsculas ASCII, dígitos y guion bajo (ej. med_acetaminofen_500_tab)."
    if err_type in {"missing", "too_short"}:
        if err_type == "too_short" and isinstance(err.get("ctx"), dict):
            min_len = err["ctx"].get("min_length", 1)
            if isinstance(min_len, int) and min_len >= 1:
                return f"Debe contener al menos {min_len} elemento(s)."
        return "Este campo es obligatorio."
    if err_type == "greater_than_equal":
        ge = (err.get("ctx") or {}).get("ge", 0)
        return f"Debe ser mayor o igual a {ge}."
    if err_type == "greater_than":
        gt = (err.get("ctx") or {}).get("gt", 0)
        return f"Debe ser mayor que {gt}."
    if err_type == "less_than_equal":
        le = (err.get("ctx") or {}).get("le")
        return f"Debe ser menor o igual a {le}."
    if err_type == "literal_error":
        expected = (err.get("ctx") or {}).get("expected")
        return f"Valor no permitido. Opciones válidas: {expected}."
    if err_type in {"int_parsing", "decimal_parsing", "float_parsing"}:
        return "Debe ingresar un valor numérico válido."
    if err_type == "bool_parsing":
        return "Debe indicar verdadero o falso."
    return raw_msg


def parse_admin_medication_payload(
    raw_payload: Any,
    *,
    expected_medication_id: str | None = None,
) -> AdminMedicationWritePayload:
    """Valida estructura, átomos y rangos del medicamento devolviendo errores por campo."""
    if not isinstance(raw_payload, dict):
        raise CaseAdminError(
            status_code=http_status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="El cuerpo de la solicitud debe ser un objeto JSON válido.",
            errors=[{"field": "id", "message": "Formato JSON inválido."}],
        )

    try:
        parsed = AdminMedicationWritePayload.model_validate(raw_payload)
    except ValidationError as exc:
        field_errors: list[dict[str, str]] = []
        for err in exc.errors():
            loc_parts = [str(part) for part in err.get("loc", ())]
            field_path = ".".join(loc_parts) if loc_parts else "id"
            message = _humanize_med_error(err)
            if not loc_parts and "edad" in message.lower():
                field_path = "edad_max_anios"
            field_errors.append({"field": field_path, "message": message})
        raise CaseAdminError(
            status_code=http_status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Se encontraron {len(field_errors)} error(es) de validación en el medicamento.",
            errors=field_errors,
        ) from exc

    if expected_medication_id is not None and parsed.id != expected_medication_id:
        raise CaseAdminError(
            status_code=http_status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="El identificador del medicamento no puede modificarse al editar.",
            errors=[
                {
                    "field": "id",
                    "message": (
                        f"El ID '{expected_medication_id}' es inmutable y debe conservarse al editar."
                    ),
                }
            ],
        )

    return parsed


def _build_medication_detail(med_obj: Medication) -> AdminMedicationDetailResponse:
    clase, grupos_alergia, clean_dosis = extract_medication_metadata(med_obj)
    return AdminMedicationDetailResponse(
        id=med_obj.id,
        nombre_comercial_o_generico=med_obj.nombre_comercial_o_generico,
        principio_activo=med_obj.principio_activo,
        clase_farmacologica=clase,
        grupos_alergia=grupos_alergia,
        presentacion=med_obj.presentacion,
        via=med_obj.via,
        indicaciones=[str(item) for item in (med_obj.indicaciones or ())],
        contraindicaciones=[str(item) for item in (med_obj.contraindicaciones or ())],
        interacciones=[str(item) for item in (med_obj.interacciones or ())],
        edad_min_anios=med_obj.edad_min_anios,
        edad_max_anios=med_obj.edad_max_anios,
        seguro_embarazo=med_obj.seguro_embarazo,
        dosis_referencia=clean_dosis,
        fuente_dailymed=dict(med_obj.fuente_dailymed or {}),
        activo=bool(med_obj.activo),
        prolog_facts=build_medication_prolog_clauses(med_obj),
    )


def _snapshot_medication(med_obj: Medication) -> dict[str, Any]:
    return {
        "nombre_comercial_o_generico": med_obj.nombre_comercial_o_generico,
        "principio_activo": med_obj.principio_activo,
        "presentacion": med_obj.presentacion,
        "via": med_obj.via,
        "indicaciones": list(med_obj.indicaciones or ()),
        "contraindicaciones": list(med_obj.contraindicaciones or ()),
        "interacciones": list(med_obj.interacciones or ()),
        "edad_min_anios": med_obj.edad_min_anios,
        "edad_max_anios": med_obj.edad_max_anios,
        "seguro_embarazo": med_obj.seguro_embarazo,
        "dosis_referencia": deepcopy(dict(med_obj.dosis_referencia or {})),
        "fuente_dailymed": deepcopy(dict(med_obj.fuente_dailymed or {})),
        "activo": bool(med_obj.activo),
    }


def _restore_medication_from_snapshot(
    db: OrmSession,
    medication_id: str,
    snapshot: dict[str, Any],
) -> None:
    med_obj = db.scalar(
        select(Medication)
        .execution_options(populate_existing=True)
        .where(Medication.id == medication_id)
        .with_for_update()
    )
    if med_obj is None:
        return
    for key, value in snapshot.items():
        setattr(med_obj, key, value)


def list_admin_medications(db: OrmSession) -> AdminMedicationListResponse:
    """Lista ordenada de todos los medicamentos persistidos en PostgreSQL."""
    meds = list(
        db.scalars(select(Medication).order_by(Medication.id.asc())).all()
    )
    items: list[AdminMedicationSummaryItem] = []
    for med_obj in meds:
        clase, grupos_alergia, clean_dosis = extract_medication_metadata(med_obj)
        items.append(
            AdminMedicationSummaryItem(
                id=med_obj.id,
                nombre_comercial_o_generico=med_obj.nombre_comercial_o_generico,
                principio_activo=med_obj.principio_activo,
                clase_farmacologica=clase,
                presentacion=med_obj.presentacion,
                via=med_obj.via,
                edad_min_anios=med_obj.edad_min_anios,
                edad_max_anios=med_obj.edad_max_anios,
                seguro_embarazo=med_obj.seguro_embarazo,
                estado_verificacion=str(
                    clean_dosis.get("estado_verificacion") or "verificado"
                ),
                activo=bool(med_obj.activo),
                counts=AdminMedicationCounts(
                    indicaciones=len(med_obj.indicaciones or ()),
                    contraindicaciones=len(med_obj.contraindicaciones or ()),
                    interacciones=len(med_obj.interacciones or ()),
                    grupos_alergia=len(grupos_alergia),
                ),
            )
        )
    return AdminMedicationListResponse(items=items, total=len(items))


def get_admin_medication_detail(
    db: OrmSession,
    medication_id: str,
) -> AdminMedicationDetailResponse:
    """Devuelve el detalle editable completo de un medicamento y sus hechos Prolog."""
    med_obj = db.scalar(
        select(Medication)
        .execution_options(populate_existing=True)
        .where(Medication.id == medication_id)
    )
    if med_obj is None:
        raise CaseAdminError(
            status_code=http_status.HTTP_404_NOT_FOUND,
            detail=f"No se encontró el medicamento '{medication_id}'.",
        )
    return _build_medication_detail(med_obj)


def create_admin_medication(
    db: OrmSession,
    raw_payload: Any,
) -> AdminMedicationDetailResponse:
    """Crea un medicamento en PostgreSQL y publica en SWI-Prolog solo tras commit."""
    data = parse_admin_medication_payload(raw_payload)

    with prolog_engine.sync_guard():
        if db.get(Medication, data.id) is not None:
            raise CaseAdminError(
                status_code=http_status.HTTP_409_CONFLICT,
                detail=f"Ya existe un medicamento registrado con el identificador '{data.id}'.",
                errors=[
                    {
                        "field": "id",
                        "message": f"Ya existe un medicamento registrado con el identificador '{data.id}'.",
                    }
                ],
            )

        try:
            med_obj = Medication(
                id=data.id,
                nombre_comercial_o_generico=data.nombre_comercial_o_generico,
                principio_activo=data.principio_activo,
                presentacion=data.presentacion,
                via=data.via,
                indicaciones=list(data.indicaciones),
                contraindicaciones=list(data.contraindicaciones),
                interacciones=list(data.interacciones),
                edad_min_anios=data.edad_min_anios,
                edad_max_anios=data.edad_max_anios,
                seguro_embarazo=data.seguro_embarazo,
                dosis_referencia=build_medication_dosis_json(data),
                fuente_dailymed=build_medication_fuente_json(data),
                activo=data.activo,
            )
            db.add(med_obj)
            db.flush()
            db.expire_all()
            try:
                prolog_engine.validate_facts_from_db(db)
            except Exception as exc:
                db.rollback()
                raise AdminPrologSyncError() from exc

            db.commit()
            db.expire_all()
        except AdminPrologSyncError:
            raise
        except IntegrityError as exc:
            db.rollback()
            raise CaseAdminError(
                status_code=http_status.HTTP_409_CONFLICT,
                detail="No fue posible guardar el medicamento por conflicto de integridad en PostgreSQL.",
                errors=[
                    {
                        "field": "id",
                        "message": "Conflicto de clave única en base de datos.",
                    }
                ],
            ) from exc
        except Exception:
            db.rollback()
            raise

        try:
            prolog_engine.sync_facts_from_db(db)
        except Exception as exc:
            db.rollback()
            created = db.get(Medication, data.id)
            if created is not None:
                db.delete(created)
                db.commit()
            raise AdminPrologSyncError() from exc

        reloaded = db.scalar(
            select(Medication)
            .execution_options(populate_existing=True)
            .where(Medication.id == data.id)
        )
        assert reloaded is not None
        return _build_medication_detail(reloaded)


def update_admin_medication(
    db: OrmSession,
    medication_id: str,
    raw_payload: Any,
) -> AdminMedicationDetailResponse:
    """Actualiza un medicamento existente conservando su ID y recargando Prolog post-commit."""
    with prolog_engine.sync_guard():
        med_obj = db.scalar(
            select(Medication)
            .execution_options(populate_existing=True)
            .where(Medication.id == medication_id)
            .with_for_update()
        )
        if med_obj is None:
            raise CaseAdminError(
                status_code=http_status.HTTP_404_NOT_FOUND,
                detail=f"No se encontró el medicamento '{medication_id}'.",
            )

        data = parse_admin_medication_payload(
            raw_payload, expected_medication_id=medication_id
        )
        previous_snapshot = _snapshot_medication(med_obj)

        try:
            med_obj.nombre_comercial_o_generico = data.nombre_comercial_o_generico
            med_obj.principio_activo = data.principio_activo
            med_obj.presentacion = data.presentacion
            med_obj.via = data.via
            med_obj.indicaciones = list(data.indicaciones)
            med_obj.contraindicaciones = list(data.contraindicaciones)
            med_obj.interacciones = list(data.interacciones)
            med_obj.edad_min_anios = data.edad_min_anios
            med_obj.edad_max_anios = data.edad_max_anios
            med_obj.seguro_embarazo = data.seguro_embarazo
            med_obj.dosis_referencia = build_medication_dosis_json(data)
            med_obj.fuente_dailymed = build_medication_fuente_json(data)
            med_obj.activo = data.activo

            db.flush()
            db.expire_all()
            try:
                prolog_engine.validate_facts_from_db(db)
            except Exception as exc:
                db.rollback()
                raise AdminPrologSyncError() from exc

            db.commit()
            db.expire_all()
        except AdminPrologSyncError:
            raise
        except IntegrityError as exc:
            db.rollback()
            raise CaseAdminError(
                status_code=http_status.HTTP_409_CONFLICT,
                detail="No fue posible actualizar el medicamento por conflicto de integridad en PostgreSQL.",
                errors=[
                    {
                        "field": "id",
                        "message": "Conflicto de clave en base de datos.",
                    }
                ],
            ) from exc
        except Exception:
            db.rollback()
            raise

        try:
            prolog_engine.sync_facts_from_db(db)
        except Exception as exc:
            db.rollback()
            _restore_medication_from_snapshot(db, medication_id, previous_snapshot)
            db.commit()
            raise AdminPrologSyncError() from exc

        reloaded = db.scalar(
            select(Medication)
            .execution_options(populate_existing=True)
            .where(Medication.id == medication_id)
        )
        assert reloaded is not None
        return _build_medication_detail(reloaded)
