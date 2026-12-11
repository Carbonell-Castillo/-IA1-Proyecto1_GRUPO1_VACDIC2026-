"""Cargador idempotente del catálogo farmacéutico JSON -> PostgreSQL (#27)."""

import json
from pathlib import Path
from typing import Any

from sqlalchemy.orm import Session

from app.config import settings
from app.models import Medication
from app.schemas.admin_medications import AdminMedicationWritePayload


def _to_json_number(value: Any) -> int | float | None:
    if value is None:
        return None
    f_val = float(value)
    if f_val.is_integer():
        return int(f_val)
    return f_val


def build_medication_dosis_json(data: AdminMedicationWritePayload) -> dict[str, Any]:
    """Serializa dosis_referencia preservando metadatos clínicos sin perder compatibilidad JSONB."""
    dosis = data.dosis_referencia
    payload: dict[str, Any] = {
        "valor": _to_json_number(dosis.valor),
        "unidad": dosis.unidad,
        "poblacion": dosis.poblacion,
        "frecuencia_horas": _to_json_number(dosis.frecuencia_horas),
        "max_diario": _to_json_number(dosis.max_diario),
        "max_diario_unidad": dosis.max_diario_unidad,
        "estado_verificacion": dosis.estado_verificacion,
        "nota_posologia": dosis.nota_posologia,
        "clase_farmacologica": data.clase_farmacologica,
        "grupos_alergia": list(data.grupos_alergia),
    }
    if dosis.tabla_peso_kg is not None:
        payload["tabla_peso_kg"] = dosis.tabla_peso_kg
    if dosis.dosis_por_kg_dia is not None:
        payload["dosis_por_kg_dia"] = dosis.dosis_por_kg_dia
    return payload


def build_medication_fuente_json(data: AdminMedicationWritePayload) -> dict[str, Any]:
    """Serializa fuente_dailymed validada para JSONB."""
    fuente = data.fuente_dailymed
    return {
        "url": fuente.url,
        "setid": fuente.setid,
        "producto_etiqueta": fuente.producto_etiqueta,
        "seccion": fuente.seccion,
        "fecha_consulta": fuente.fecha_consulta,
    }


def _apply_payload_to_medication(
    med_obj: Medication,
    data: AdminMedicationWritePayload,
) -> None:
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


def load_medications_dict(
    db: Session,
    payload: dict[str, Any],
    *,
    overwrite_existing: bool = False,
) -> list[str]:
    """Carga medicamentos validados de forma atómica preservando registros ya existentes."""
    raw_items = payload.get("medications")
    if not isinstance(raw_items, list):
        raise ValueError("El catálogo JSON debe incluir una lista 'medications'.")

    parsed_items = [
        AdminMedicationWritePayload.model_validate(item) for item in raw_items
    ]
    seen_ids: set[str] = set()
    for item in parsed_items:
        if item.id in seen_ids:
            raise ValueError(f"Identificador de medicamento duplicado en JSON: {item.id}")
        seen_ids.add(item.id)

    loaded_ids: list[str] = []
    try:
        for item in parsed_items:
            existing = db.get(Medication, item.id)
            if existing is None:
                med_obj = Medication(id=item.id)
                _apply_payload_to_medication(med_obj, item)
                db.add(med_obj)
                loaded_ids.append(item.id)
            elif overwrite_existing:
                _apply_payload_to_medication(existing, item)
                loaded_ids.append(item.id)
        db.commit()
    except Exception:
        db.rollback()
        raise

    return loaded_ids


def load_medications_file(
    db: Session,
    catalog_path: Path,
    *,
    overwrite_existing: bool = False,
) -> list[str]:
    """Lee un catálogo JSON desde disco y lo carga en PostgreSQL sin sobrescribir por defecto."""
    raw_text = catalog_path.read_text(encoding="utf-8")
    payload = json.loads(raw_text)
    return load_medications_dict(db, payload, overwrite_existing=overwrite_existing)


def seed_default_medications(
    db: Session,
    catalog_path: str | Path | None = None,
    *,
    overwrite_existing: bool = False,
) -> list[str]:
    """Siembra los 21 medicamentos verificados sin sobrescribir ediciones administrativas."""
    target = Path(catalog_path or settings.medication_seed_path)
    if not target.is_file():
        return []
    return load_medications_file(db, target, overwrite_existing=overwrite_existing)
