"""Cargador transaccional e idempotente de casos clínicos JSON hacia PostgreSQL."""

import json
from pathlib import Path
from typing import Any
import uuid

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.config import settings
from app.models import (
    Candidate,
    Case,
    Evidence,
    Patient,
    RiskFactor,
    Statement,
)
from app.schemas.case_seed import CaseSeedPayload


def deterministic_patient_uuid(case_id: str) -> uuid.UUID:
    """Genera un UUID determinista y estable para el paciente asociado al caso."""
    return uuid.uuid5(uuid.NAMESPACE_URL, f"logic-detective:patient:{case_id}")


def _upsert_case_children(
    db: Session,
    case_id: str,
    model_cls: type[Candidate | Evidence | RiskFactor | Statement],
    incoming_ids: set[str],
    records: list[dict[str, Any]],
) -> None:
    """Sincroniza filas hijas por clave compuesta (case_id, id) sin duplicar."""
    for attrs in records:
        item_id = attrs["id"]
        existing = db.get(model_cls, (case_id, item_id))
        if existing is None:
            db.add(model_cls(case_id=case_id, **attrs))
        else:
            for field, value in attrs.items():
                if field != "id":
                    setattr(existing, field, value)

    if incoming_ids:
        db.execute(
            delete(model_cls).where(
                model_cls.case_id == case_id,
                model_cls.id.not_in(incoming_ids),
            )
        )
    else:
        db.execute(delete(model_cls).where(model_cls.case_id == case_id))


def load_case_dict(
    db: Session,
    payload: dict[str, Any],
    *,
    overwrite_existing: bool = True,
) -> Case:
    """Valida e inserta un caso clínico; solo sobrescribe existentes si overwrite_existing=True."""
    data = CaseSeedPayload.model_validate(payload)
    case_id = data.case.id

    existing_case = db.get(Case, case_id)
    if existing_case is not None and not overwrite_existing:
        return existing_case

    try:
        case_obj = existing_case
        if case_obj is None:
            case_obj = Case(
                id=case_id,
                titulo=data.case.titulo,
                motivo_consulta=data.case.motivo_consulta,
                dificultad_sugerida=data.case.dificultad_sugerida,
                activo=data.case.activo,
            )
            db.add(case_obj)
        else:
            case_obj.titulo = data.case.titulo
            case_obj.motivo_consulta = data.case.motivo_consulta
            case_obj.dificultad_sugerida = data.case.dificultad_sugerida
            case_obj.activo = data.case.activo

        db.flush()

        patient_obj = db.scalar(select(Patient).where(Patient.case_id == case_id))
        if patient_obj is None:
            patient_obj = Patient(
                id=deterministic_patient_uuid(case_id),
                case_id=case_id,
                edad_anios=data.patient.edad_anios,
                peso_kg=data.patient.peso_kg,
                sexo=data.patient.sexo,
                embarazo=data.patient.embarazo,
                alergias=data.patient.alergias,
                enfermedades_cronicas=data.patient.enfermedades_cronicas,
                medicamentos_actuales=data.patient.medicamentos_actuales,
            )
            db.add(patient_obj)
        else:
            patient_obj.edad_anios = data.patient.edad_anios
            patient_obj.peso_kg = data.patient.peso_kg
            patient_obj.sexo = data.patient.sexo
            patient_obj.embarazo = data.patient.embarazo
            patient_obj.alergias = data.patient.alergias
            patient_obj.enfermedades_cronicas = data.patient.enfermedades_cronicas
            patient_obj.medicamentos_actuales = data.patient.medicamentos_actuales

        _upsert_case_children(
            db,
            case_id,
            Candidate,
            {c.id for c in data.candidates},
            [
                {
                    "id": c.id,
                    "nombre": c.nombre,
                    "complicaciones_asociadas": c.complicaciones_asociadas,
                }
                for c in data.candidates
            ],
        )
        _upsert_case_children(
            db,
            case_id,
            Evidence,
            {e.id for e in data.evidences},
            [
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
            ],
        )
        _upsert_case_children(
            db,
            case_id,
            RiskFactor,
            {r.id for r in data.risk_factors},
            [
                {
                    "id": r.id,
                    "categoria": r.categoria,
                    "descripcion": r.descripcion,
                    "valor": r.valor,
                    "visible_inicio": r.visible_inicio,
                }
                for r in data.risk_factors
            ],
        )
        _upsert_case_children(
            db,
            case_id,
            Statement,
            {s.id for s in data.statements},
            [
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
            ],
        )

        db.commit()
    except Exception:
        db.rollback()
        raise

    db.refresh(case_obj)
    return case_obj


def load_case_file(
    db: Session,
    path: str | Path,
    *,
    overwrite_existing: bool = True,
) -> Case:
    """Lee un archivo JSON de caso clínico y lo carga en PostgreSQL."""
    file_path = Path(path)
    payload = json.loads(file_path.read_text(encoding="utf-8"))
    return load_case_dict(db, payload, overwrite_existing=overwrite_existing)


def seed_default_cases(
    db: Session,
    data_dir: str | Path | None = None,
    *,
    overwrite_existing: bool = False,
) -> list[str]:
    """Carga los JSON semilla preservando por defecto casos ya existentes en PostgreSQL."""
    target_dir = Path(data_dir or settings.seed_data_dir)
    if not target_dir.is_dir():
        return []

    loaded_ids: list[str] = []
    for json_file in sorted(target_dir.glob("*.json")):
        case_obj = load_case_file(
            db, json_file, overwrite_existing=overwrite_existing
        )
        loaded_ids.append(case_obj.id)
    return loaded_ids
