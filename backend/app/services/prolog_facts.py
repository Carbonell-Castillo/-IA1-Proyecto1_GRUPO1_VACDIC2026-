"""Generador de hechos Prolog normalizados a partir de casos persistidos en PostgreSQL."""

from decimal import Decimal
import re
from typing import Any
import unicodedata

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models import Case

DYNAMIC_PREDICATES: tuple[tuple[str, int], ...] = (
    ("db_caso", 4),
    ("db_paciente", 7),
    ("db_candidata", 3),
    ("db_evidencia", 9),
    ("db_antecedente", 5),
    ("db_declaracion", 7),
)

_NON_ATOM_CHARS = re.compile(r"[^a-z0-9_]+")
_NUMERIC_TEXT = re.compile(r"^-?\d+(?:\.\d+)?$")


def normalize_atom(raw: str | None, fallback: str = "desconocido") -> str:
    """Convierte cualquier cadena en un átomo Prolog seguro ^[a-z][a-z0-9_]*$."""
    if not raw:
        return fallback
    normalized = unicodedata.normalize("NFKD", str(raw))
    ascii_text = normalized.encode("ascii", "ignore").decode("ascii").lower()
    cleaned = _NON_ATOM_CHARS.sub("_", ascii_text).strip("_")
    cleaned = re.sub(r"_+", "_", cleaned)
    if not cleaned:
        return fallback
    if not cleaned[0].isalpha():
        cleaned = f"a_{cleaned}"
    return cleaned


def prolog_quote(text: str | None) -> str:
    """Escapa texto arbitrario como átomo entrecomillado seguro en SWI-Prolog."""
    if text is None:
        return "''"
    single_line = str(text).replace("\r", " ").replace("\n", " ")
    escaped = single_line.replace("\\", "\\\\").replace("'", "''")
    return f"'{escaped}'"


def prolog_bool(value: bool) -> str:
    """Convierte booleano Python en átomo Prolog true/false."""
    return "true" if value else "false"


def prolog_number_or_na(value: str | int | float | Decimal | None) -> str:
    """Formatea valores numéricos para Prolog o devuelve el átomo na si es nulo."""
    if value is None:
        return "na"
    text = str(value).strip()
    if not text:
        return "na"
    if _NUMERIC_TEXT.fullmatch(text):
        return text
    return prolog_quote(text)


def _format_patient_terms(case_orm: Case) -> str:
    """Construye el término compuesto datos_paciente(Alergias, Cronicas, Meds)."""
    patient = case_orm.patient
    if patient is None:
        return "datos_paciente([], [], [])"

    alergias_terms: list[str] = []
    for item in patient.alergias:
        if isinstance(item, dict):
            item_id = normalize_atom(str(item.get("id", "")))
            estado = normalize_atom(str(item.get("estado", "positivo")))
            alergias_terms.append(f"alergia({item_id}, {estado})")
        else:
            alergias_terms.append(f"alergia({normalize_atom(str(item))}, positivo)")

    cronicas_terms: list[str] = []
    for item in patient.enfermedades_cronicas:
        if isinstance(item, dict):
            item_id = normalize_atom(str(item.get("id", "")))
            estado = normalize_atom(str(item.get("estado", "positivo")))
            cronicas_terms.append(f"cronica({item_id}, {estado})")
        else:
            cronicas_terms.append(f"cronica({normalize_atom(str(item))}, positivo)")

    meds_terms: list[str] = []
    for item in patient.medicamentos_actuales:
        if isinstance(item, dict):
            item_id = normalize_atom(str(item.get("id", "")))
            estado = normalize_atom(str(item.get("estado", "positivo")))
            meds_terms.append(f"medicamento({item_id}, {estado})")
        else:
            meds_terms.append(
                f"medicamento({normalize_atom(str(item))}, positivo)"
            )

    return (
        f"datos_paciente([{', '.join(alergias_terms)}], "
        f"[{', '.join(cronicas_terms)}], "
        f"[{', '.join(meds_terms)}])"
    )


def render_case_clauses(case_orm: Case) -> list[str]:
    """Genera las cláusulas Prolog (sin punto final) de un caso persistido."""
    case_atom = normalize_atom(case_orm.id)
    clauses: list[str] = [
        (
            f"db_caso({case_atom}, "
            f"{prolog_quote(case_orm.titulo)}, "
            f"{prolog_quote(case_orm.motivo_consulta)}, "
            f"{normalize_atom(case_orm.dificultad_sugerida)})"
        )
    ]

    if case_orm.patient is not None:
        patient = case_orm.patient
        patient_atom = normalize_atom(f"pac_{case_orm.id}")
        clauses.append(
            f"db_paciente({case_atom}, {patient_atom}, "
            f"{float(patient.edad_anios)}, {float(patient.peso_kg)}, "
            f"{normalize_atom(patient.sexo)}, {normalize_atom(patient.embarazo)}, "
            f"{_format_patient_terms(case_orm)})"
        )

    for cand in sorted(case_orm.candidates, key=lambda c: c.id):
        comp_list = ", ".join(
            normalize_atom(str(c)) for c in (cand.complicaciones_asociadas or [])
        )
        clauses.append(
            f"db_candidata({case_atom}, {normalize_atom(cand.id)}, [{comp_list}])"
        )

    for ev in sorted(case_orm.evidences, key=lambda e: (e.orden_temporal, e.id)):
        dia_term = str(ev.dia_inicio) if ev.dia_inicio is not None else "na"
        unidad_term = (
            normalize_atom(ev.unidad, fallback="no_aplica")
            if ev.unidad == "no_aplica"
            else prolog_quote(ev.unidad or "no_aplica")
        )
        clauses.append(
            f"db_evidencia({case_atom}, {normalize_atom(ev.id)}, "
            f"{normalize_atom(ev.tipo)}, {normalize_atom(ev.resultado)}, "
            f"{prolog_number_or_na(ev.valor_medido)}, {unidad_term}, "
            f"{dia_term}, {ev.orden_temporal}, {prolog_bool(ev.es_alarma)})"
        )

    for rf in sorted(case_orm.risk_factors, key=lambda r: r.id):
        clauses.append(
            f"db_antecedente({case_atom}, {normalize_atom(rf.id)}, "
            f"{normalize_atom(rf.categoria)}, {normalize_atom(rf.valor)}, "
            f"{prolog_bool(rf.visible_inicio)})"
        )

    for st in sorted(case_orm.statements, key=lambda s: s.id):
        momento_term = (
            normalize_atom(st.momento_temporal, fallback="na")
            if st.momento_temporal
            else "na"
        )
        clauses.append(
            f"db_declaracion({case_atom}, {normalize_atom(st.id)}, "
            f"{normalize_atom(st.fuente)}, {momento_term}, "
            f"{normalize_atom(st.ref_concepto)}, "
            f"{normalize_atom(st.valor_declarado)}, "
            f"{prolog_bool(st.visible_inicio)})"
        )

    return clauses


def render_case_facts(case_orm: Case) -> list[str]:
    """Genera los hechos Prolog terminados en punto (.) para un caso."""
    return [f"{clause}." for clause in render_case_clauses(case_orm)]


def _query_cases_for_prolog(db: Session, only_active: bool = True) -> list[Case]:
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
        .order_by(Case.id)
    )
    if only_active:
        stmt = stmt.where(Case.activo.is_(True))
    return list(db.scalars(stmt).all())


def collect_dynamic_clauses_from_db(
    db: Session, only_active: bool = True
) -> list[str]:
    """Obtiene todas las cláusulas dinámicas de los casos cargados en PostgreSQL."""
    clauses: list[str] = []
    for case_orm in _query_cases_for_prolog(db, only_active=only_active):
        clauses.extend(render_case_clauses(case_orm))
    return clauses


def render_knowledge_base_from_db(
    db: Session, only_active: bool = True
) -> str:
    """Genera el texto completo de hechos Prolog desde PostgreSQL (con directivas dynamic)."""
    lines: list[str] = [
        "% Base de conocimiento dinamica generada desde PostgreSQL.",
        "",
    ]
    for pred, arity in DYNAMIC_PREDICATES:
        lines.append(f":- dynamic {pred}/{arity}.")
    lines.append("")

    for case_orm in _query_cases_for_prolog(db, only_active=only_active):
        lines.append(f"% --- Caso: {normalize_atom(case_orm.id)} ---")
        lines.extend(render_case_facts(case_orm))
        lines.append("")

    return "\n".join(lines).rstrip() + "\n"
