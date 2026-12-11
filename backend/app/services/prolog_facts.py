"""Generador de hechos Prolog normalizados a partir de casos persistidos en PostgreSQL."""

from decimal import Decimal, InvalidOperation
import re
from typing import Any
import unicodedata

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models import Case, Medication

DYNAMIC_PREDICATES: tuple[tuple[str, int], ...] = (
    ("db_catalogo_farmacia_activo", 0),
    ("db_caso", 4),
    ("db_paciente", 7),
    ("db_candidata", 3),
    ("db_evidencia", 9),
    ("db_antecedente", 5),
    ("db_declaracion", 7),
    ("db_regla_compatibilidad", 6),
    ("db_regla_exclusion", 6),
    ("db_medicamento", 7),
    ("db_medicamento_indicacion", 2),
    ("db_medicamento_contraindicacion", 2),
    ("db_medicamento_interaccion", 2),
    ("db_medicamento_limites", 4),
    ("db_medicamento_alergia_cruzada", 2),
    ("db_medicamento_dosis", 8),
    ("db_medicamento_dosis_peso", 8),
    ("db_medicamento_fuente", 5),
)

_SAFE_ATOM_FULL = re.compile(r"^[a-z][a-z0-9_]*$")
_NON_ATOM_CHARS = re.compile(r"[^a-z0-9_]+")
_NUMERIC_TEXT = re.compile(r"^-?\d+(?:\.\d+)?$")
_HASTA_PESO_KG_PATTERN = re.compile(r"hasta_(\d+(?:_\d+)?)_kg", re.IGNORECASE)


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


def prolog_decimal_or_no_aplica(
    value: str | int | float | Decimal | None,
) -> str:
    """Formatea números exactos (preservando 0 y decimales) o no_aplica si es nulo."""
    if value is None or isinstance(value, bool):
        return "no_aplica"
    text = str(value).strip()
    if not text:
        return "no_aplica"
    try:
        dec = Decimal(text)
    except (InvalidOperation, ValueError):
        return "no_aplica"
    if not dec.is_finite():
        return "no_aplica"
    if dec == dec.to_integral_value():
        return str(int(dec))
    return format(dec, "f").rstrip("0").rstrip(".")


def prolog_unit_or_atom(raw: str | None, fallback: str = "no_aplica") -> str:
    """Devuelve átomo bare si es seguro o comillas simples en unidades como 'mg/kg/dia'."""
    if raw is None:
        return fallback
    text = str(raw).strip()
    if not text:
        return fallback
    if _SAFE_ATOM_FULL.fullmatch(text):
        return text
    return prolog_quote(text)


def extract_medication_metadata(
    med_orm: Medication,
) -> tuple[str, list[str], dict[str, Any]]:
    """Extrae clase_farmacologica, grupos_alergia y dosis_referencia limpia."""
    raw_dosis = dict(med_orm.dosis_referencia or {})
    raw_clase = raw_dosis.pop("clase_farmacologica", None)
    clase = normalize_atom(
        str(raw_clase) if raw_clase else "sin_clasificar",
        fallback="sin_clasificar",
    )
    principio_atom = normalize_atom(med_orm.principio_activo)
    raw_grupos = raw_dosis.pop("grupos_alergia", None)
    if isinstance(raw_grupos, list) and raw_grupos:
        grupos = list(
            dict.fromkeys(
                normalize_atom(str(item))
                for item in raw_grupos
                if str(item).strip()
            )
        )
        if not grupos:
            grupos = [principio_atom]
    else:
        grupos = [principio_atom]
    return clase, grupos, raw_dosis


def build_medication_clauses(med_orm: Medication) -> list[str]:
    """Genera las cláusulas db_medicamento* (sin punto final) alineadas a catalogo_farmacia.pl."""
    med_atom = normalize_atom(med_orm.id)
    principio_atom = normalize_atom(med_orm.principio_activo)
    clase_atom, grupos_alergia, dosis = extract_medication_metadata(med_orm)
    via_atom = normalize_atom(med_orm.via, fallback="oral")

    clauses: list[str] = [
        (
            f"db_medicamento({med_atom}, "
            f"{prolog_quote(med_orm.nombre_comercial_o_generico)}, "
            f"{principio_atom}, "
            f"{clase_atom}, "
            f"{prolog_quote(med_orm.presentacion)}, "
            f"{via_atom}, "
            f"{prolog_bool(bool(med_orm.activo))})"
        )
    ]

    for enfermedad_id in med_orm.indicaciones or ():
        clauses.append(
            f"db_medicamento_indicacion({med_atom}, {normalize_atom(str(enfermedad_id))})"
        )

    for condicion_id in med_orm.contraindicaciones or ():
        clauses.append(
            f"db_medicamento_contraindicacion({med_atom}, {normalize_atom(str(condicion_id))})"
        )

    for sustancia_id in med_orm.interacciones or ():
        clauses.append(
            f"db_medicamento_interaccion({med_atom}, {normalize_atom(str(sustancia_id))})"
        )

    clauses.append(
        f"db_medicamento_limites({med_atom}, "
        f"{prolog_decimal_or_no_aplica(med_orm.edad_min_anios)}, "
        f"{prolog_decimal_or_no_aplica(med_orm.edad_max_anios)}, "
        f"{normalize_atom(med_orm.seguro_embarazo, fallback='desconocido')})"
    )

    for grupo in grupos_alergia:
        clauses.append(
            f"db_medicamento_alergia_cruzada({principio_atom}, {grupo})"
        )

    valor_term = prolog_decimal_or_no_aplica(dosis.get("valor"))
    unidad_term = prolog_unit_or_atom(dosis.get("unidad"))
    poblacion_term = normalize_atom(
        str(dosis.get("poblacion") or "general"), fallback="general"
    )
    frecuencia_term = prolog_decimal_or_no_aplica(dosis.get("frecuencia_horas"))
    max_diario_term = prolog_decimal_or_no_aplica(dosis.get("max_diario"))
    max_unidad_term = prolog_unit_or_atom(dosis.get("max_diario_unidad"))
    estado_verif_term = normalize_atom(
        str(dosis.get("estado_verificacion") or "verificado"),
        fallback="verificado",
    )
    clauses.append(
        f"db_medicamento_dosis({med_atom}, {valor_term}, {unidad_term}, "
        f"{poblacion_term}, {frecuencia_term}, {max_diario_term}, "
        f"{max_unidad_term}, {estado_verif_term})"
    )

    tabla_peso = dosis.get("tabla_peso_kg")
    if isinstance(tabla_peso, list):
        for band in tabla_peso:
            if not isinstance(band, dict):
                continue
            dosis_band = prolog_decimal_or_no_aplica(band.get("dosis_mg"))
            clauses.append(
                f"db_medicamento_dosis_peso({med_atom}, banda_peso, "
                f"{prolog_decimal_or_no_aplica(band.get('min_kg'))}, "
                f"{prolog_decimal_or_no_aplica(band.get('max_kg'))}, "
                f"{dosis_band}, {dosis_band}, mg, {frecuencia_term})"
            )

    dosis_kg_dia = dosis.get("dosis_por_kg_dia")
    if isinstance(dosis_kg_dia, dict):
        max_kg_val = dosis_kg_dia.get("max_kg")
        if max_kg_val is None and isinstance(dosis_kg_dia.get("poblacion"), str):
            match_max_kg = _HASTA_PESO_KG_PATTERN.search(dosis_kg_dia["poblacion"])
            if match_max_kg:
                max_kg_val = match_max_kg.group(1).replace("_", ".")
        clauses.append(
            f"db_medicamento_dosis_peso({med_atom}, por_kg_dia, "
            f"{prolog_decimal_or_no_aplica(dosis_kg_dia.get('min_kg'))}, "
            f"{prolog_decimal_or_no_aplica(max_kg_val)}, "
            f"{prolog_decimal_or_no_aplica(dosis_kg_dia.get('min'))}, "
            f"{prolog_decimal_or_no_aplica(dosis_kg_dia.get('max'))}, "
            f"{prolog_unit_or_atom(dosis_kg_dia.get('unidad'), fallback='mg')}, "
            f"{prolog_decimal_or_no_aplica(dosis_kg_dia.get('frecuencia_horas') or dosis.get('frecuencia_horas'))})"
        )

    fuente = dict(med_orm.fuente_dailymed or {})
    clauses.append(
        f"db_medicamento_fuente({med_atom}, "
        f"{prolog_quote(fuente.get('setid') or 'na')}, "
        f"{prolog_quote(fuente.get('url') or '')}, "
        f"{prolog_quote(fuente.get('seccion') or '')}, "
        f"{prolog_quote(fuente.get('fecha_consulta') or '')})"
    )

    return clauses


def build_medication_prolog_clauses(medication: Medication) -> list[str]:
    """Genera los hechos Prolog terminados en punto (.) para un medicamento."""
    return [f"{clause}." for clause in build_medication_clauses(medication)]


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

    clauses.extend(_render_rule_clauses(case_atom, case_orm.reglas or []))
    return clauses


def _render_rule_clauses(case_atom: str, reglas: list[Any]) -> list[str]:
    """Reglas ejecutables de casos importados (#48), con el formato del motor común."""
    clauses: list[str] = []
    for regla in reglas:
        if not isinstance(regla, dict):
            continue
        regla_atom = normalize_atom(str(regla.get("regla_id")))
        cand_atom = normalize_atom(str(regla.get("candidata_id")))
        if regla.get("tipo") == "compatibilidad":
            evs = ", ".join(
                f"ev({normalize_atom(str(e['id']))}, {normalize_atom(str(e['valor']))})"
                for e in regla.get("evidencias") or []
            )
            ants = ", ".join(
                f"ant({normalize_atom(str(a['id']))}, {normalize_atom(str(a['valor']))})"
                for a in regla.get("antecedentes") or []
            )
            dia_min = int(regla.get("dia_min", 0))
            dia_max = int(regla.get("dia_max", 365))
            clauses.append(
                f"db_regla_compatibilidad({case_atom}, {cand_atom}, {regla_atom}, "
                f"[{evs}], [{ants}], rango_dias({dia_min}, {dia_max}))"
            )
        elif regla.get("tipo") == "exclusion":
            ev_atom = normalize_atom(str(regla.get("evidencia_id")))
            valor_atom = normalize_atom(str(regla.get("valor")))
            clauses.append(
                f"db_regla_exclusion({case_atom}, {cand_atom}, {regla_atom}, "
                f"{ev_atom}, {valor_atom}, criterio_exclusion_{ev_atom}_{valor_atom})"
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


def _query_medications_for_prolog(
    db: Session, only_active: bool = True
) -> list[Medication]:
    stmt = (
        select(Medication)
        .execution_options(populate_existing=True)
        .order_by(Medication.id)
    )
    if only_active:
        stmt = stmt.where(Medication.activo.is_(True))
    return list(db.scalars(stmt).all())


def collect_dynamic_clauses_from_db(
    db: Session, only_active: bool = True
) -> list[str]:
    """Obtiene todas las cláusulas dinámicas de casos y medicamentos en PostgreSQL."""
    clauses: list[str] = ["db_catalogo_farmacia_activo"]
    for case_orm in _query_cases_for_prolog(db, only_active=only_active):
        clauses.extend(render_case_clauses(case_orm))
    seen_allergy_pairs: set[str] = set()
    for med_orm in _query_medications_for_prolog(db, only_active=only_active):
        for clause in build_medication_clauses(med_orm):
            if clause.startswith("db_medicamento_alergia_cruzada("):
                if clause in seen_allergy_pairs:
                    continue
                seen_allergy_pairs.add(clause)
            clauses.append(clause)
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
    lines.append("db_catalogo_farmacia_activo.")
    lines.append("")

    for case_orm in _query_cases_for_prolog(db, only_active=only_active):
        lines.append(f"% --- Caso: {normalize_atom(case_orm.id)} ---")
        lines.extend(render_case_facts(case_orm))
        lines.append("")

    for med_orm in _query_medications_for_prolog(db, only_active=only_active):
        lines.append(f"% --- Medicamento: {normalize_atom(med_orm.id)} ---")
        lines.extend(build_medication_prolog_clauses(med_orm))
        lines.append("")

    return "\n".join(lines).rstrip() + "\n"
