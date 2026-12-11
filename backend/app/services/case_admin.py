"""Servicio transaccional y de validación por campo para administración de casos (#26)."""

from copy import deepcopy
from typing import Any
import uuid

from fastapi import status as http_status
from pydantic import ValidationError
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session as OrmSession, selectinload

from app.models import (
    Candidate,
    Case,
    Evidence,
    Patient,
    RiskFactor,
    Session as SessionModel,
    SessionAction,
    SessionReport,
    Statement,
)
from app.schemas.admin_cases import (
    AdminCandidateOut,
    AdminCaseCounts,
    AdminCaseDetailResponse,
    AdminCaseInfoOut,
    AdminCaseListResponse,
    AdminCaseSummaryItem,
    AdminCaseWritePayload,
    AdminEvidenceOut,
    AdminPatientOut,
    AdminPatientSummary,
    AdminRiskFactorOut,
    AdminStatementOut,
)
from app.services.case_loader import _upsert_case_children, deterministic_patient_uuid
from app.services.prolog_engine import prolog_engine


class CaseAdminError(Exception):
    """Error estructurado de validación o conflicto en operaciones administrativas."""

    def __init__(
        self,
        status_code: int,
        detail: str,
        errors: list[dict[str, str]] | None = None,
        *,
        code: str | None = None,
        retryable: bool = False,
    ) -> None:
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail
        self.errors = errors or []
        self.code = code
        self.retryable = retryable


class AdminPrologSyncError(CaseAdminError):
    """Error 503 recuperable tras revertir PostgreSQL cuando falla la recarga Prolog."""

    def __init__(
        self,
        detail: str = (
            "No fue posible recargar los hechos en SWI-Prolog. "
            "Los cambios en PostgreSQL fueron revertidos de forma atómica; "
            "es seguro reintentar sin generar duplicados."
        ),
    ) -> None:
        super().__init__(
            status_code=http_status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=detail,
            code="prolog_sync_failed",
            retryable=True,
        )


def _humanize_pydantic_error(err: dict[str, Any]) -> str:
    err_type = str(err.get("type", ""))
    raw_msg = str(err.get("msg", "Valor inválido."))
    if raw_msg.startswith("Value error, "):
        return raw_msg[len("Value error, ") :]
    if err_type == "string_pattern_mismatch":
        return "Debe usar minúsculas ASCII, dígitos y guion bajo (ej. caso_gripe_01)."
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


def parse_admin_case_payload(
    raw_payload: Any,
    *,
    expected_case_id: str | None = None,
    expected_patient_id: str | None = None,
) -> AdminCaseWritePayload:
    """Valida estructura, dominios e integridad cruzada devolviendo errores por campo."""
    if not isinstance(raw_payload, dict):
        raise CaseAdminError(
            status_code=http_status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="El cuerpo de la solicitud debe ser un objeto JSON válido.",
            errors=[{"field": "case", "message": "Formato JSON inválido."}],
        )

    try:
        parsed = AdminCaseWritePayload.model_validate(raw_payload)
    except ValidationError as exc:
        field_errors: list[dict[str, str]] = []
        for err in exc.errors():
            loc_parts = [str(part) for part in err.get("loc", ())]
            field_path = ".".join(loc_parts) if loc_parts else "case"
            message = _humanize_pydantic_error(err)
            if field_path == "patient" and "embarazo" in message.lower():
                field_path = "patient.embarazo"
            field_errors.append(
                {
                    "field": field_path,
                    "message": message,
                }
            )
        raise CaseAdminError(
            status_code=http_status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=(
                f"Se encontraron {len(field_errors)} error(es) de validación en el expediente."
            ),
            errors=field_errors,
        ) from exc

    cross_errors: list[dict[str, str]] = []

    if expected_case_id is not None and parsed.case.id != expected_case_id:
        cross_errors.append(
            {
                "field": "case.id",
                "message": (
                    f"El ID del caso '{expected_case_id}' es inmutable y debe conservarse al editar."
                ),
            }
        )
    if (
        expected_patient_id is not None
        and parsed.patient.id is not None
        and str(parsed.patient.id) != expected_patient_id
    ):
        cross_errors.append(
            {
                "field": "patient.id",
                "message": (
                    f"El ID del paciente '{expected_patient_id}' es inmutable y debe conservarse al editar."
                ),
            }
        )

    if (
        parsed.patient.case_id is not None
        and parsed.patient.case_id != parsed.case.id
        and (expected_case_id is None or parsed.case.id == expected_case_id)
    ):
        cross_errors.append(
            {
                "field": "patient.case_id",
                "message": (
                    f"El case_id del paciente ('{parsed.patient.case_id}') no coincide con '{parsed.case.id}'."
                ),
            }
        )

    seen_candidates: set[str] = set()
    for idx, cand in enumerate(parsed.candidates):
        if cand.id in seen_candidates:
            cross_errors.append(
                {
                    "field": f"candidates.{idx}.id",
                    "message": f"El ID de candidata '{cand.id}' está duplicado.",
                }
            )
        seen_candidates.add(cand.id)

    global_finding_ids: dict[str, str] = {}
    for section_name, items, label in (
        ("evidences", parsed.evidences, "evidencias"),
        ("risk_factors", parsed.risk_factors, "antecedentes"),
        ("statements", parsed.statements, "declaraciones"),
    ):
        section_seen: set[str] = set()
        for idx, item in enumerate(items):
            if item.id in section_seen:
                cross_errors.append(
                    {
                        "field": f"{section_name}.{idx}.id",
                        "message": f"El ID '{item.id}' está duplicado dentro de {label}.",
                    }
                )
            elif item.id in global_finding_ids:
                other_section = global_finding_ids[item.id]
                cross_errors.append(
                    {
                        "field": f"{section_name}.{idx}.id",
                        "message": (
                            f"El ID '{item.id}' colisiona con otro elemento en '{other_section}'."
                        ),
                    }
                )
            section_seen.add(item.id)
            global_finding_ids.setdefault(item.id, label)

    if cross_errors:
        raise CaseAdminError(
            status_code=http_status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=(
                f"Se encontraron {len(cross_errors)} error(es) de integridad en el expediente."
            ),
            errors=cross_errors,
        )

    return parsed


def _collect_case_references(
    db: OrmSession,
    case_id: str,
) -> tuple[int, set[str], set[str]]:
    """Retorna conteo de sesiones e IDs referenciados en historial clínico."""
    session_ids = list(
        db.scalars(
            select(SessionModel.id).where(SessionModel.case_id == case_id)
        ).all()
    )
    if not session_ids:
        return 0, set(), set()

    target_ids = set(
        db.scalars(
            select(SessionAction.target_id).where(
                SessionAction.session_id.in_(session_ids)
            )
        ).all()
    )

    candidate_ids: set[str] = set()
    reports = db.execute(
        select(
            SessionReport.user_diagnosis,
            SessionReport.engine_diagnosis,
            SessionReport.reference_diagnosis,
        ).where(SessionReport.session_id.in_(session_ids))
    ).all()
    for user_diag, engine_diag, ref_diag in reports:
        for diag_id in (user_diag, engine_diag, ref_diag):
            if diag_id:
                candidate_ids.add(str(diag_id))

    return len(session_ids), candidate_ids, target_ids


def _build_case_detail(
    db: OrmSession,
    case_obj: Case,
) -> AdminCaseDetailResponse:
    if case_obj.patient is None:
        raise CaseAdminError(
            status_code=http_status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"El caso '{case_obj.id}' no tiene paciente asociado.",
        )

    sessions_count, referenced_candidates, referenced_targets = (
        _collect_case_references(db, case_obj.id)
    )
    patient = case_obj.patient

    return AdminCaseDetailResponse(
        case=AdminCaseInfoOut(
            id=case_obj.id,
            titulo=case_obj.titulo,
            motivo_consulta=case_obj.motivo_consulta,
            dificultad_sugerida=case_obj.dificultad_sugerida,
            activo=case_obj.activo,
            created_at=case_obj.created_at,
            updated_at=case_obj.updated_at,
        ),
        patient=AdminPatientOut(
            id=patient.id,
            case_id=patient.case_id,
            edad_anios=patient.edad_anios,
            peso_kg=patient.peso_kg,
            sexo=patient.sexo,
            embarazo=patient.embarazo,
            alergias=list(patient.alergias or []),
            enfermedades_cronicas=list(patient.enfermedades_cronicas or []),
            medicamentos_actuales=list(patient.medicamentos_actuales or []),
        ),
        candidates=[
            AdminCandidateOut(
                id=cand.id,
                nombre=cand.nombre,
                complicaciones_asociadas=[
                    str(item) for item in (cand.complicaciones_asociadas or [])
                ],
            )
            for cand in sorted(case_obj.candidates, key=lambda item: item.id)
        ],
        evidences=[
            AdminEvidenceOut(
                id=ev.id,
                tipo=ev.tipo,
                descripcion=ev.descripcion,
                resultado=ev.resultado,
                valor_medido=ev.valor_medido,
                unidad=ev.unidad,
                dia_inicio=ev.dia_inicio,
                orden_temporal=ev.orden_temporal,
                visible_inicio=ev.visible_inicio,
                es_alarma=ev.es_alarma,
            )
            for ev in sorted(
                case_obj.evidences, key=lambda item: (item.orden_temporal, item.id)
            )
        ],
        risk_factors=[
            AdminRiskFactorOut(
                id=rf.id,
                categoria=rf.categoria,
                descripcion=rf.descripcion,
                valor=rf.valor,
                visible_inicio=rf.visible_inicio,
            )
            for rf in sorted(case_obj.risk_factors, key=lambda item: item.id)
        ],
        statements=[
            AdminStatementOut(
                id=st.id,
                fuente=st.fuente,
                texto=st.texto,
                momento_temporal=st.momento_temporal,
                ref_concepto=st.ref_concepto,
                valor_declarado=st.valor_declarado,
                visible_inicio=st.visible_inicio,
            )
            for st in sorted(case_obj.statements, key=lambda item: item.id)
        ],
        sessions_count=sessions_count,
        referenced_candidate_ids=sorted(referenced_candidates),
        referenced_target_ids=sorted(referenced_targets),
    )


def _load_case_complete(
    db: OrmSession,
    case_id: str,
    *,
    lock_for_update: bool = False,
) -> Case | None:
    stmt = (
        select(Case)
        .options(
            selectinload(Case.patient),
            selectinload(Case.candidates),
            selectinload(Case.evidences),
            selectinload(Case.risk_factors),
            selectinload(Case.statements),
        )
        .execution_options(populate_existing=True)
        .where(Case.id == case_id)
    )
    if lock_for_update:
        stmt = stmt.with_for_update()
    return db.scalar(stmt)


def list_admin_cases(db: OrmSession) -> AdminCaseListResponse:
    """Lista todos los casos con resumen del paciente y conteos clínicos."""
    cases = list(
        db.scalars(
            select(Case)
            .options(
                selectinload(Case.patient),
                selectinload(Case.candidates),
                selectinload(Case.evidences),
                selectinload(Case.risk_factors),
                selectinload(Case.statements),
            )
            .order_by(Case.id.asc())
        ).all()
    )
    if not cases:
        return AdminCaseListResponse(items=[], total=0)

    session_counts_rows = db.execute(
        select(SessionModel.case_id, func.count(SessionModel.id)).group_by(
            SessionModel.case_id
        )
    ).all()
    sessions_by_case = {cid: int(cnt) for cid, cnt in session_counts_rows}

    items: list[AdminCaseSummaryItem] = []
    for case_obj in cases:
        sintomas = sum(1 for ev in case_obj.evidences if ev.tipo == "sintoma")
        signos = sum(1 for ev in case_obj.evidences if ev.tipo == "signo")
        pruebas = sum(1 for ev in case_obj.evidences if ev.tipo == "prueba")
        sessions_count = sessions_by_case.get(case_obj.id, 0)
        patient = case_obj.patient

        items.append(
            AdminCaseSummaryItem(
                id=case_obj.id,
                titulo=case_obj.titulo,
                motivo_consulta=case_obj.motivo_consulta,
                dificultad_sugerida=case_obj.dificultad_sugerida,
                activo=case_obj.activo,
                created_at=case_obj.created_at,
                updated_at=case_obj.updated_at,
                patient=(
                    AdminPatientSummary(
                        id=patient.id,
                        edad_anios=patient.edad_anios,
                        peso_kg=patient.peso_kg,
                        sexo=patient.sexo,
                        embarazo=patient.embarazo,
                    )
                    if patient is not None
                    else None
                ),
                counts=AdminCaseCounts(
                    candidates=len(case_obj.candidates),
                    sintomas=sintomas,
                    signos=signos,
                    pruebas=pruebas,
                    evidences=len(case_obj.evidences),
                    risk_factors=len(case_obj.risk_factors),
                    statements=len(case_obj.statements),
                ),
                sessions_count=sessions_count,
                has_sessions=sessions_count > 0,
            )
        )

    return AdminCaseListResponse(items=items, total=len(items))


def get_admin_case_detail(db: OrmSession, case_id: str) -> AdminCaseDetailResponse:
    """Obtiene el expediente editable completo o responde 404 si no existe."""
    case_obj = _load_case_complete(db, case_id)
    if case_obj is None:
        raise CaseAdminError(
            status_code=http_status.HTTP_404_NOT_FOUND,
            detail=f"No se encontró el caso clínico '{case_id}'.",
        )
    return _build_case_detail(db, case_obj)


def _children_records(data: AdminCaseWritePayload) -> tuple[
    list[dict[str, Any]],
    list[dict[str, Any]],
    list[dict[str, Any]],
    list[dict[str, Any]],
]:
    candidates = [
        {
            "id": c.id,
            "nombre": c.nombre,
            "complicaciones_asociadas": c.complicaciones_asociadas,
        }
        for c in data.candidates
    ]
    evidences = [
        {
            "id": e.id,
            "tipo": e.tipo,
            "descripcion": e.descripcion,
            "resultado": e.resultado,
            "valor_medido": e.valor_medido,
            "unidad": e.unidad,
            "dia_inicio": e.dia_inicio,
            "orden_temporal": e.orden_temporal,
            "visible_inicio": e.visible_inicio,
            "es_alarma": e.es_alarma,
        }
        for e in data.evidences
    ]
    risk_factors = [
        {
            "id": r.id,
            "categoria": r.categoria,
            "descripcion": r.descripcion,
            "valor": r.valor,
            "visible_inicio": r.visible_inicio,
        }
        for r in data.risk_factors
    ]
    statements = [
        {
            "id": s.id,
            "fuente": s.fuente,
            "texto": s.texto,
            "momento_temporal": s.momento_temporal,
            "ref_concepto": s.ref_concepto,
            "valor_declarado": s.valor_declarado,
            "visible_inicio": s.visible_inicio,
        }
        for s in data.statements
    ]
    return candidates, evidences, risk_factors, statements


def _snapshot_case_for_rollback(case_obj: Case) -> dict[str, Any]:
    """Captura una copia inmutable en memoria para revertir si falla la recarga Prolog post-commit."""
    patient = case_obj.patient
    return {
        "case": {
            "titulo": case_obj.titulo,
            "motivo_consulta": case_obj.motivo_consulta,
            "dificultad_sugerida": case_obj.dificultad_sugerida,
            "activo": case_obj.activo,
        },
        "patient": (
            {
                "id": patient.id,
                "edad_anios": patient.edad_anios,
                "peso_kg": patient.peso_kg,
                "sexo": patient.sexo,
                "embarazo": patient.embarazo,
                "alergias": deepcopy(patient.alergias),
                "enfermedades_cronicas": deepcopy(patient.enfermedades_cronicas),
                "medicamentos_actuales": deepcopy(patient.medicamentos_actuales),
            }
            if patient is not None
            else None
        ),
        "candidates": [
            {
                "id": c.id,
                "nombre": c.nombre,
                "complicaciones_asociadas": list(c.complicaciones_asociadas or []),
            }
            for c in case_obj.candidates
        ],
        "evidences": [
            {
                "id": e.id,
                "tipo": e.tipo,
                "descripcion": e.descripcion,
                "resultado": e.resultado,
                "valor_medido": e.valor_medido,
                "unidad": e.unidad,
                "dia_inicio": e.dia_inicio,
                "orden_temporal": e.orden_temporal,
                "visible_inicio": e.visible_inicio,
                "es_alarma": e.es_alarma,
            }
            for e in case_obj.evidences
        ],
        "risk_factors": [
            {
                "id": r.id,
                "categoria": r.categoria,
                "descripcion": r.descripcion,
                "valor": r.valor,
                "visible_inicio": r.visible_inicio,
            }
            for r in case_obj.risk_factors
        ],
        "statements": [
            {
                "id": s.id,
                "fuente": s.fuente,
                "texto": s.texto,
                "momento_temporal": s.momento_temporal,
                "ref_concepto": s.ref_concepto,
                "valor_declarado": s.valor_declarado,
                "visible_inicio": s.visible_inicio,
            }
            for s in case_obj.statements
        ],
    }


def _restore_case_from_snapshot(
    db: OrmSession,
    case_id: str,
    snapshot: dict[str, Any],
) -> None:
    """Restaura un expediente existente al estado previo capturado en memoria."""
    case_obj = _load_case_complete(db, case_id, lock_for_update=True)
    if case_obj is None:
        return

    case_data = snapshot["case"]
    case_obj.titulo = case_data["titulo"]
    case_obj.motivo_consulta = case_data["motivo_consulta"]
    case_obj.dificultad_sugerida = case_data["dificultad_sugerida"]
    case_obj.activo = case_data["activo"]

    patient_data = snapshot["patient"]
    if patient_data is not None:
        if case_obj.patient is None:
            db.add(Patient(case_id=case_id, **patient_data))
        else:
            case_obj.patient.edad_anios = patient_data["edad_anios"]
            case_obj.patient.peso_kg = patient_data["peso_kg"]
            case_obj.patient.sexo = patient_data["sexo"]
            case_obj.patient.embarazo = patient_data["embarazo"]
            case_obj.patient.alergias = patient_data["alergias"]
            case_obj.patient.enfermedades_cronicas = patient_data["enfermedades_cronicas"]
            case_obj.patient.medicamentos_actuales = patient_data["medicamentos_actuales"]

    cand_rows = snapshot["candidates"]
    ev_rows = snapshot["evidences"]
    rf_rows = snapshot["risk_factors"]
    st_rows = snapshot["statements"]
    _upsert_case_children(db, case_id, Candidate, {c["id"] for c in cand_rows}, cand_rows)
    _upsert_case_children(db, case_id, Evidence, {e["id"] for e in ev_rows}, ev_rows)
    _upsert_case_children(db, case_id, RiskFactor, {r["id"] for r in rf_rows}, rf_rows)
    _upsert_case_children(db, case_id, Statement, {s["id"] for s in st_rows}, st_rows)


def create_admin_case(
    db: OrmSession,
    raw_payload: Any,
    reglas: list[dict[str, Any]] | None = None,
) -> AdminCaseDetailResponse:
    """Crea un expediente completo y su paciente en una transacción atómica.

    `reglas` (opcional) son las reglas ejecutables ya validadas de un caso importado (#48).
    """
    data = parse_admin_case_payload(raw_payload)
    patient_uuid = (
        uuid.UUID(data.patient.id)
        if data.patient.id is not None
        else deterministic_patient_uuid(data.case.id)
    )
    cand_rows, ev_rows, rf_rows, st_rows = _children_records(data)

    with prolog_engine.sync_guard():
        conflict_errors: list[dict[str, str]] = []
        if db.get(Case, data.case.id) is not None:
            conflict_errors.append(
                {
                    "field": "case.id",
                    "message": f"Ya existe un caso registrado con el identificador '{data.case.id}'.",
                }
            )
        if db.get(Patient, patient_uuid) is not None:
            conflict_errors.append(
                {
                    "field": "patient.id",
                    "message": f"Ya existe un paciente registrado con el identificador '{patient_uuid}'.",
                }
            )
        if conflict_errors:
            raise CaseAdminError(
                status_code=http_status.HTTP_409_CONFLICT,
                detail="Existe un conflicto con identificadores ya registrados.",
                errors=conflict_errors,
            )

        try:
            case_obj = Case(
                id=data.case.id,
                titulo=data.case.titulo,
                motivo_consulta=data.case.motivo_consulta,
                dificultad_sugerida=data.case.dificultad_sugerida,
                activo=data.case.activo,
                reglas=reglas or [],
            )
            db.add(case_obj)
            db.flush()

            db.add(
                Patient(
                    id=patient_uuid,
                    case_id=data.case.id,
                    edad_anios=data.patient.edad_anios,
                    peso_kg=data.patient.peso_kg,
                    sexo=data.patient.sexo,
                    embarazo=data.patient.embarazo,
                    alergias=data.patient.alergias,
                    enfermedades_cronicas=data.patient.enfermedades_cronicas,
                    medicamentos_actuales=data.patient.medicamentos_actuales,
                )
            )

            _upsert_case_children(
                db, data.case.id, Candidate, {c["id"] for c in cand_rows}, cand_rows
            )
            _upsert_case_children(
                db, data.case.id, Evidence, {e["id"] for e in ev_rows}, ev_rows
            )
            _upsert_case_children(
                db, data.case.id, RiskFactor, {r["id"] for r in rf_rows}, rf_rows
            )
            _upsert_case_children(
                db, data.case.id, Statement, {s["id"] for s in st_rows}, st_rows
            )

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
                detail="No fue posible guardar el caso por conflicto de integridad en PostgreSQL.",
                errors=[{"field": "case.id", "message": "Conflicto de clave única en base de datos."}],
            ) from exc
        except Exception:
            db.rollback()
            raise

        try:
            prolog_engine.sync_facts_from_db(db)
        except Exception as exc:
            db.rollback()
            created_row = db.get(Case, data.case.id)
            if created_row is not None:
                db.delete(created_row)
                db.commit()
            raise AdminPrologSyncError() from exc

        reloaded = _load_case_complete(db, data.case.id)
        assert reloaded is not None
        return _build_case_detail(db, reloaded)


def update_admin_case(
    db: OrmSession,
    case_id: str,
    raw_payload: Any,
) -> AdminCaseDetailResponse:
    """Actualiza un expediente existente preservando IDs de caso y paciente de forma atómica."""
    with prolog_engine.sync_guard():
        existing_case = _load_case_complete(db, case_id, lock_for_update=True)
        if existing_case is None:
            raise CaseAdminError(
                status_code=http_status.HTTP_404_NOT_FOUND,
                detail=f"No se encontró el caso clínico '{case_id}'.",
            )

        data = parse_admin_case_payload(
            raw_payload,
            expected_case_id=existing_case.id,
            expected_patient_id=(
                str(existing_case.patient.id)
                if existing_case.patient is not None
                else None
            ),
        )

        _sessions_count, referenced_candidates, referenced_targets = _collect_case_references(
            db, case_id
        )
        incoming_candidate_ids = {c.id for c in data.candidates}
        incoming_evidence_ids = {e.id for e in data.evidences}
        incoming_risk_ids = {r.id for r in data.risk_factors}
        incoming_statement_ids = {s.id for s in data.statements}

        ref_errors: list[dict[str, str]] = []
        removed_ref_candidates = sorted(
            (
                {c.id for c in existing_case.candidates} - incoming_candidate_ids
            )
            & referenced_candidates
        )
        if removed_ref_candidates:
            ref_errors.append(
                {
                    "field": "candidates",
                    "message": (
                        "No se pueden eliminar candidatas referenciadas por sesiones existentes: "
                        + ", ".join(removed_ref_candidates)
                    ),
                }
            )

        for section_key, existing_items, incoming_ids, label in (
            ("evidences", existing_case.evidences, incoming_evidence_ids, "evidencias"),
            ("risk_factors", existing_case.risk_factors, incoming_risk_ids, "antecedentes"),
            ("statements", existing_case.statements, incoming_statement_ids, "declaraciones"),
        ):
            removed_refs = sorted(
                ({item.id for item in existing_items} - incoming_ids)
                & referenced_targets
            )
            if removed_refs:
                ref_errors.append(
                    {
                        "field": section_key,
                        "message": (
                            f"No se pueden eliminar {label} con historial en sesiones previas: "
                            + ", ".join(removed_refs)
                        ),
                    }
                )

        if ref_errors:
            raise CaseAdminError(
                status_code=http_status.HTTP_409_CONFLICT,
                detail="Algunos elementos no pueden eliminarse porque tienen referencias en sesiones históricas.",
                errors=ref_errors,
            )

        previous_snapshot = _snapshot_case_for_rollback(existing_case)
        cand_rows, ev_rows, rf_rows, st_rows = _children_records(data)

        try:
            existing_case.titulo = data.case.titulo
            existing_case.motivo_consulta = data.case.motivo_consulta
            existing_case.dificultad_sugerida = data.case.dificultad_sugerida
            existing_case.activo = data.case.activo

            if existing_case.patient is None:
                db.add(
                    Patient(
                        id=deterministic_patient_uuid(existing_case.id),
                        case_id=existing_case.id,
                        edad_anios=data.patient.edad_anios,
                        peso_kg=data.patient.peso_kg,
                        sexo=data.patient.sexo,
                        embarazo=data.patient.embarazo,
                        alergias=data.patient.alergias,
                        enfermedades_cronicas=data.patient.enfermedades_cronicas,
                        medicamentos_actuales=data.patient.medicamentos_actuales,
                    )
                )
            else:
                existing_case.patient.edad_anios = data.patient.edad_anios
                existing_case.patient.peso_kg = data.patient.peso_kg
                existing_case.patient.sexo = data.patient.sexo
                existing_case.patient.embarazo = data.patient.embarazo
                existing_case.patient.alergias = data.patient.alergias
                existing_case.patient.enfermedades_cronicas = (
                    data.patient.enfermedades_cronicas
                )
                existing_case.patient.medicamentos_actuales = (
                    data.patient.medicamentos_actuales
                )

            _upsert_case_children(
                db, case_id, Candidate, incoming_candidate_ids, cand_rows
            )
            _upsert_case_children(
                db, case_id, Evidence, incoming_evidence_ids, ev_rows
            )
            _upsert_case_children(
                db, case_id, RiskFactor, incoming_risk_ids, rf_rows
            )
            _upsert_case_children(
                db, case_id, Statement, incoming_statement_ids, st_rows
            )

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
                detail="No fue posible actualizar el caso por conflicto de integridad en PostgreSQL.",
                errors=[{"field": "case.id", "message": "Conflicto de clave en base de datos."}],
            ) from exc
        except Exception:
            db.rollback()
            raise

        try:
            prolog_engine.sync_facts_from_db(db)
        except Exception as exc:
            db.rollback()
            _restore_case_from_snapshot(db, case_id, previous_snapshot)
            db.commit()
            raise AdminPrologSyncError() from exc

        reloaded = _load_case_complete(db, case_id)
        assert reloaded is not None
        return _build_case_detail(db, reloaded)
