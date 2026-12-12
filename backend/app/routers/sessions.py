"""Router de sesiones clínicas, investigación progresiva, bitácora y cierre."""

import logging
from typing import Any, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status as http_status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session as OrmSession, selectinload

from app.db import get_db
from app.models import (
    Case,
    Evidence,
    MulticaseRound,
    RiskFactor,
    Session as SessionModel,
    SessionAction,
    SessionReport,
    Statement,
)
from app.schemas.sessions import (
    ActionCategory,
    ActionInputType,
    AlarmItem,
    CandidateEvaluationItem,
    ComplicationItem,
    ContradictionItem,
    DiagnosticoPrologSummary,
    DosisCalculada,
    FinishSessionRequest,
    FinishSessionResponse,
    GroupedActionsCatalog,
    HintSuggestedAction,
    HiddenClinicalActionItem,
    HiddenStatementActionItem,
    PatientPublicInfo,
    PharmacyAlternativeItem,
    PharmacyDiscardedItem,
    PharmacyRecommendedItem,
    PharmacyReportData,
    RankingCandidataItem,
    RevealedEvidenceItem,
    RevealedRiskItem,
    RevealedStatementItem,
    SessionActionCreateRequest,
    SessionActionExecutionResponse,
    SessionActionLogItem,
    SessionActionsListResponse,
    SessionClosureSummary,
    SessionCreateRequest,
    SessionDetailResponse,
    SessionDifficulty,
    SessionListItem,
    SessionListResponse,
    SessionReportResponse,
    SessionScore,
    SessionHintResponse,
    SessionHintRequest,
    SessionStatus,
    TimelineEventItem,
)
from app.services import clock
from app.services.medication_catalog import load_medication_metadata_map
from app.services.prolog_facts import normalize_atom
from app.services.prolog_engine import (
    ALLOWED_PREGNANCY_STATES,
    RevealedAntecedent,
    RevealedEvidence,
    RevealedStatement,
    _statement_day,
    prolog_engine,
)
from app.services.scoring import Puntuacion, calcular_puntuacion
from app.services.session_graph import build_prolog_session_graph

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/sessions", tags=["sessions"])

DIFFICULTY_HINTS_LIMIT: dict[SessionDifficulty, int] = {
    "facil": 5,
    "normal": 3,
    "dificil": 1,
}

API_TO_DB_ACTION: dict[ActionInputType, str] = {
    "revelar_evidencia": "reveal_evidence",
    "revelar_antecedente": "reveal_risk",
    "revelar_declaracion": "reveal_statement",
}

DB_TO_API_ACTION: dict[str, ActionInputType] = {
    "reveal_evidence": "revelar_evidencia",
    "reveal_risk": "revelar_antecedente",
    "reveal_statement": "revelar_declaracion",
}

SAFE_STATEMENT_ACTION_LABELS: dict[str, str] = {
    "dec_prueba_previa_negativa": "Interrogar al paciente sobre una prueba previa",
}


def _normalize_difficulty(raw: str) -> SessionDifficulty:
    if raw in ("facil", "normal", "dificil"):
        return raw  # type: ignore[return-value]
    return "normal"


def _humanize_slug(raw_id: str, prefixes: tuple[str, ...]) -> str:
    """Genera una etiqueta neutra desde el identificador sin filtrar hallazgos ocultos."""
    cleaned = raw_id.strip()
    for prefix in prefixes:
        if cleaned.startswith(prefix):
            cleaned = cleaned[len(prefix) :]
            break
    words = [part for part in cleaned.split("_") if part]
    if not words:
        return raw_id
    text = " ".join(words)
    return text[0].upper() + text[1:]


def _build_action_label(
    categoria: ActionCategory,
    item_id: str,
    fuente: str | None = None,
) -> str:
    """Construye la etiqueta visible antes de revelar sin incluir descripciones con pistas."""
    if categoria == "sintoma":
        return f"Explorar síntoma: {_humanize_slug(item_id, ('ev_',))}"
    if categoria == "signo":
        return f"Evaluar signo: {_humanize_slug(item_id, ('ev_',))}"
    if categoria == "prueba":
        return f"Solicitar prueba: {_humanize_slug(item_id, ('ev_',))}"
    if categoria == "antecedente":
        return f"Consultar antecedente: {_humanize_slug(item_id, ('ant_',))}"
    fuente_txt = "familiar" if fuente == "familiar" else "paciente"
    if categoria == "declaracion":
        return SAFE_STATEMENT_ACTION_LABELS.get(
            item_id,
            f"Interrogar al {fuente_txt} sobre una declaración",
        )
    return f"Interrogar al {fuente_txt} sobre una declaración"


def _load_case_complete(db: OrmSession, case_id: str) -> Case:
    """Carga el caso clínico completo desde PostgreSQL o responde 404."""
    case_obj = db.scalar(
        select(Case)
        .options(
            selectinload(Case.patient),
            selectinload(Case.candidates),
            selectinload(Case.evidences),
            selectinload(Case.risk_factors),
            selectinload(Case.statements),
        )
        .where(Case.id == case_id)
    )
    if case_obj is None or case_obj.patient is None:
        raise HTTPException(
            status_code=http_status.HTTP_404_NOT_FOUND,
            detail="El caso asociado a la sesión no está completo.",
        )
    return case_obj


def _load_session_with_case(db: OrmSession, session_id: UUID) -> tuple[SessionModel, Case]:
    """Carga sesión, bitácora, informe y caso clínico desde PostgreSQL o responde 404."""
    session_obj = db.scalar(
        select(SessionModel)
        .options(
            selectinload(SessionModel.actions),
            selectinload(SessionModel.report),
        )
        .execution_options(populate_existing=True)
        .where(SessionModel.id == session_id)
    )
    if session_obj is None:
        raise HTTPException(
            status_code=http_status.HTTP_404_NOT_FOUND,
            detail="Sesión clínica no encontrada.",
        )

    case_obj = _load_case_complete(db, session_obj.case_id)
    return session_obj, case_obj


def _build_log_item(
    act: SessionAction,
    api_type: ActionInputType,
    evidence_by_id: dict[str, Evidence],
    risk_by_id: dict[str, RiskFactor],
    statement_by_id: dict[str, Statement],
) -> SessionActionLogItem:
    """Construye un elemento de bitácora seguro para un hallazgo ya revelado."""
    if api_type == "revelar_evidencia":
        ev = evidence_by_id.get(act.target_id)
        categoria: ActionCategory = ev.tipo if ev else "prueba"
        resumen = (
            f"{_build_action_label(categoria, act.target_id)} -> {ev.resultado}"
            if ev
            else act.target_id
        )
    elif api_type == "revelar_antecedente":
        rf = risk_by_id.get(act.target_id)
        categoria = "antecedente"
        resumen = (
            f"{_build_action_label('antecedente', act.target_id)} -> {rf.valor}"
            if rf
            else act.target_id
        )
    else:
        st = statement_by_id.get(act.target_id)
        categoria = "declaracion"
        fuente = st.fuente if st else "paciente"
        resumen = (
            f"{_build_action_label('declaracion', act.target_id, fuente=fuente)} -> {st.valor_declarado}"
            if st
            else act.target_id
        )

    return SessionActionLogItem(
        id=act.id,
        sequence_order=act.sequence_order,
        action_type=api_type,
        target_id=act.target_id,
        categoria=categoria,
        resumen=resumen,
        created_at=act.created_at,
    )


def _extract_revealed_context(
    case_obj: Case,
    ordered_actions: list[SessionAction],
) -> tuple[
    set[str],
    set[str],
    set[str],
    list[RevealedEvidence],
    list[RevealedAntecedent],
    list[RevealedStatement],
]:
    """Determina los IDs revelados y los pares validados que se enviarán a Prolog."""
    revealed_ev_ids = {ev.id for ev in case_obj.evidences if ev.visible_inicio}
    revealed_ant_ids = {rf.id for rf in case_obj.risk_factors if rf.visible_inicio}
    revealed_dec_ids = {st.id for st in case_obj.statements if st.visible_inicio}

    for act in ordered_actions:
        if act.action_type == "reveal_evidence":
            revealed_ev_ids.add(act.target_id)
        elif act.action_type == "reveal_risk":
            revealed_ant_ids.add(act.target_id)
        elif act.action_type == "reveal_statement":
            revealed_dec_ids.add(act.target_id)

    sorted_evidences = sorted(
        case_obj.evidences,
        key=lambda ev: (ev.orden_temporal, ev.id),
    )
    sorted_risks = sorted(case_obj.risk_factors, key=lambda rf: rf.id)

    revealed_for_prolog_evs = [
        RevealedEvidence(
            id=ev.id,
            valor=ev.resultado,
            dia_inicio=ev.dia_inicio,
        )
        for ev in sorted_evidences
        if ev.id in revealed_ev_ids
    ]
    revealed_for_prolog_ants = [
        RevealedAntecedent(id=rf.id, valor=rf.valor)
        for rf in sorted_risks
        if rf.id in revealed_ant_ids
    ]
    revealed_for_prolog_decs = [
        RevealedStatement(
            id=st.id,
            fuente=st.fuente,
            momento_temporal=st.momento_temporal,
            ref_concepto=st.ref_concepto,
            valor_declarado=st.valor_declarado,
        )
        for st in sorted(case_obj.statements, key=lambda statement: statement.id)
        if st.id in revealed_dec_ids
    ]
    return (
        revealed_ev_ids,
        revealed_ant_ids,
        revealed_dec_ids,
        revealed_for_prolog_evs,
        revealed_for_prolog_ants,
        revealed_for_prolog_decs,
    )


def _evaluate_candidates_and_diagnosis(
    case_obj: Case,
    prolog_session_token: str,
    revealed_evs: list[RevealedEvidence],
    revealed_ants: list[RevealedAntecedent],
) -> tuple[list[CandidateEvaluationItem], DiagnosticoPrologSummary]:
    """Ejecuta compatibilidad, exclusiones y ranking diagnóstico en SWI-Prolog."""
    sorted_candidates = sorted(case_obj.candidates, key=lambda cand: cand.id)
    candidate_names = {cand.id: cand.nombre for cand in sorted_candidates}

    prolog_results = prolog_engine.evaluar_sesion_candidatas(
        case_id=case_obj.id,
        session_id=prolog_session_token,
        candidate_ids=[cand.id for cand in sorted_candidates],
        evidencias_reveladas=revealed_evs,
        antecedentes_revelados=revealed_ants,
    )
    diag_raw = prolog_engine.evaluar_diagnostico(
        case_id=case_obj.id,
        session_id=prolog_session_token,
        evidencias_reveladas=revealed_evs,
        antecedentes_revelados=revealed_ants,
    )
    ranking_raw = diag_raw["ranking_candidatas"]
    ranking_by_id = {row["candidata_id"]: row for row in ranking_raw}
    rank_order = {
        row["candidata_id"]: idx for idx, row in enumerate(ranking_raw)
    }

    evaluaciones = [
        CandidateEvaluationItem(
            id=row["candidata_id"],
            nombre=candidate_names[row["candidata_id"]],
            estado=row["estado"],
            nivel_probabilidad=ranking_by_id.get(row["candidata_id"], {}).get(
                "nivel_probabilidad", "indeterminado"
            ),
            puntaje_academico=ranking_by_id.get(row["candidata_id"], {}).get(
                "puntaje_academico", 0
            ),
            criterios_cumplidos=row["criterios_cumplidos"],
            criterios_faltantes=row["criterios_faltantes"],
            tiene_criterios_ocultos_pendientes=row[
                "tiene_criterios_ocultos_pendientes"
            ],
            evidencias_soporte=row["evidencias_soporte"],
            evidencias_clave=row["evidencias_clave"],
            evidencias_a_favor=ranking_by_id.get(row["candidata_id"], {}).get(
                "evidencias_a_favor", []
            ),
            motivos_descarte=ranking_by_id.get(row["candidata_id"], {}).get(
                "motivos_descarte", []
            ),
            reglas_activadas=row["reglas_activadas"],
            motivo=row["motivo"],
            explicacion=row["explicacion"],
        )
        for row in prolog_results
    ]
    evaluaciones.sort(
        key=lambda item: (rank_order.get(item.id, 999_999), item.id)
    )

    diag_id = diag_raw["diagnostico_probable"]
    diagnostico_prolog = DiagnosticoPrologSummary(
        diagnostico_probable=diag_id,
        diagnostico_probable_nombre=candidate_names.get(diag_id),
        estado_diagnostico=diag_raw["estado_diagnostico"],
        nivel_probabilidad=diag_raw["nivel_probabilidad"],
        reglas_activadas=diag_raw["reglas_activadas"],
        ranking_candidatas=[
            RankingCandidataItem(
                id=row["candidata_id"],
                nombre=candidate_names.get(row["candidata_id"], row["candidata_id"]),
                estado=row["estado"],
                nivel_probabilidad=row["nivel_probabilidad"],
                puntaje_academico=row["puntaje_academico"],
                evidencias_a_favor=row["evidencias_a_favor"],
                motivos_descarte=row["motivos_descarte"],
                reglas_activadas=row["reglas_candidata"],
            )
            for row in ranking_raw
        ],
    )
    return evaluaciones, diagnostico_prolog


def _evaluate_candidates_for_session(
    case_obj: Case,
    prolog_session_token: str,
    revealed_evs: list[RevealedEvidence],
    revealed_ants: list[RevealedAntecedent],
) -> list[CandidateEvaluationItem]:
    """Ejecuta la inferencia de todas las candidatas en SWI-Prolog."""
    evaluaciones, _diag = _evaluate_candidates_and_diagnosis(
        case_obj=case_obj,
        prolog_session_token=prolog_session_token,
        revealed_evs=revealed_evs,
        revealed_ants=revealed_ants,
    )
    return evaluaciones


def _build_linea_temporal(
    case_obj: Case,
    revealed_ev_ids: set[str],
    revealed_dec_ids: set[str],
) -> list[TimelineEventItem]:
    """Construye la línea temporal clínica exclusivamente con hallazgos revelados."""
    events: list[TimelineEventItem] = []

    for ev in case_obj.evidences:
        if ev.id not in revealed_ev_ids:
            continue
        etiqueta_temporal = (
            f"Día {ev.dia_inicio}"
            if ev.dia_inicio is not None
            else "Momento clínico"
        )
        events.append(
            TimelineEventItem(
                id=ev.id,
                categoria=ev.tipo,
                fuente=None,
                titulo=_build_action_label(ev.tipo, ev.id),
                detalle=ev.descripcion,
                resultado=ev.resultado,
                dia=ev.dia_inicio,
                etiqueta_temporal=etiqueta_temporal,
                orden_temporal=ev.orden_temporal,
                es_alarma=ev.es_alarma,
            )
        )

    for idx, st in enumerate(sorted(case_obj.statements, key=lambda item: item.id)):
        if st.id not in revealed_dec_ids:
            continue
        dia = _statement_day(st.momento_temporal)
        etiqueta_temporal = (
            f"Día {dia}"
            if dia is not None
            else (st.momento_temporal or "Declaración en consulta")
        )
        events.append(
            TimelineEventItem(
                id=st.id,
                categoria="declaracion",
                fuente=st.fuente,
                titulo=_build_action_label("declaracion", st.id, fuente=st.fuente),
                detalle=st.texto,
                resultado=st.valor_declarado,
                dia=dia,
                etiqueta_temporal=etiqueta_temporal,
                orden_temporal=1000 + idx,
                es_alarma=False,
            )
        )

    events.sort(
        key=lambda item: (
            0 if item.dia is not None else 1,
            item.dia if item.dia is not None else 999_999,
            item.orden_temporal,
            item.id,
        )
    )
    return events


def _pick_primary_engine_diagnosis(
    evaluaciones: list[CandidateEvaluationItem],
) -> tuple[str, str]:
    """Selecciona el diagnóstico compatible mejor respaldado según SWI-Prolog."""
    compatible = [item for item in evaluaciones if item.estado == "compatible"]
    if not compatible:
        return ("evidencia_insuficiente", "Evidencia insuficiente en SWI-Prolog")

    best = max(
        compatible,
        key=lambda item: (
            len(item.reglas_activadas),
            len(item.criterios_cumplidos),
            len(item.evidencias_soporte),
        ),
    )
    return (best.id, best.nombre)


def _extract_positive_patient_atoms(entries: Any) -> list[str]:
    """Extrae átomos seguros únicamente de antecedentes personales confirmados positivos."""
    if not isinstance(entries, list):
        return []
    seen: set[str] = set()
    atoms: list[str] = []
    for item in entries:
        raw_id = ""
        if isinstance(item, dict):
            estado = str(item.get("estado") or "").strip().lower()
            if estado != "positivo":
                continue
            raw_id = str(item.get("id") or "").strip()
        elif isinstance(item, str):
            raw_id = item.strip()
        else:
            continue

        if not raw_id:
            continue
        candidate = normalize_atom(raw_id, fallback="")
        if candidate and candidate not in seen:
            seen.add(candidate)
            atoms.append(candidate)
    return atoms


def _evaluate_pharmacy_recommendation(
    db: OrmSession,
    case_obj: Case,
    session_id: UUID,
    candidate_names: dict[str, str],
    diagnostico_prolog: DiagnosticoPrologSummary,
    user_diagnosis: str,
    alarmas_eval: dict[str, Any],
) -> PharmacyReportData:
    """Evalúa recomendaciones, descartes y alternativas en SWI-Prolog y enriquece metadatos."""
    diag_probable = diagnostico_prolog.diagnostico_probable
    diagnostico_sustentado = (
        diagnostico_prolog.estado_diagnostico == "confirmado_probable"
        and diag_probable in candidate_names
    )

    # Los filtros farmacológicos comprueban seguridad para un paciente, pero no
    # justifican por sí mismos una indicación para el cuadro actual. Nunca usar
    # el diagnóstico propuesto por el usuario como sustituto de evidencia clínica
    # revelada. Las alarmas sí siguen su camino normal para priorizar referencia.
    if not diagnostico_sustentado and not (alarmas_eval.get("alarmas") or []):
        return PharmacyReportData(
            estado_farmacia="evidencia_insuficiente",
            resumen_codigo="no_recomendar_por_evidencia_insuficiente",
            diagnostico_evaluado="evidencia_insuficiente",
            diagnostico_evaluado_nombre="Evidencia insuficiente en SWI-Prolog",
            origen_diagnostico="evidencia_insuficiente",
            recomendados=[],
            descartados=[],
            alternativas=[],
            reglas_activadas=[],
        )

    if diagnostico_sustentado:
        diagnostico_evaluado = diag_probable
        origen_diagnostico: Literal["motor_prolog", "propuesta_usuario"] = "motor_prolog"
    else:
        diagnostico_evaluado = user_diagnosis
        origen_diagnostico = "propuesta_usuario"

    patient = case_obj.patient
    if patient is None:
        edad_anios = None
        peso_kg = None
        embarazo_val = "desconocido"
        alergias_pos: list[str] = []
        cronicas_pos: list[str] = []
        meds_pos: list[str] = []
    else:
        edad_anios = (
            patient.edad_anios
            if patient.edad_anios is not None and float(patient.edad_anios) >= 0
            else None
        )
        peso_kg = (
            patient.peso_kg
            if patient.peso_kg is not None and float(patient.peso_kg) > 0
            else None
        )
        embarazo_val = (
            patient.embarazo
            if patient.embarazo in ALLOWED_PREGNANCY_STATES
            else "desconocido"
        )
        alergias_pos = _extract_positive_patient_atoms(patient.alergias)
        cronicas_pos = _extract_positive_patient_atoms(patient.enfermedades_cronicas)
        meds_pos = _extract_positive_patient_atoms(patient.medicamentos_actuales)

    pharmacy_raw = prolog_engine.recomendar_tratamiento(
        case_id=case_obj.id,
        session_id=str(session_id),
        diagnostico_id=diagnostico_evaluado,
        edad_anios=edad_anios,
        peso_kg=peso_kg,
        embarazo=embarazo_val,
        alergias_positivas=alergias_pos,
        cronicas_positivas=cronicas_pos,
        medicamentos_actuales=meds_pos,
        alarmas_activas=alarmas_eval.get("alarmas") or [],
    )

    med_meta = load_medication_metadata_map(db)

    # O07: dosis por peso y edad con dosis.pl; si falla, el informe sigue con la de referencia.
    dose_ids = [
        entry["medicamento_id"]
        for entry in pharmacy_raw["recomendados"] + pharmacy_raw["alternativas"]
        if entry["medicamento_id"] != "referencia_medica"
    ]
    try:
        dosis_map = (
            prolog_engine.calcular_dosis(
                medicamento_ids=dose_ids,
                edad_anios=edad_anios,
                peso_kg=peso_kg,
                embarazo=embarazo_val,
                alergias_positivas=alergias_pos,
                cronicas_positivas=cronicas_pos,
                medicamentos_actuales=meds_pos,
            )
            if dose_ids
            else {}
        )
    except Exception:  # noqa: BLE001
        logger.exception("No se pudo calcular la dosis con dosis.pl")
        dosis_map = {}

    def _dosis(med_id: str) -> DosisCalculada | None:
        data = dosis_map.get(med_id)
        if not data:
            return None
        try:
            return DosisCalculada(**data)
        except ValueError:
            logger.exception("Dosis con formato inesperado para %s", med_id)
            return None

    def _med_name(med_id: str) -> str:
        if med_id == "referencia_medica":
            return "Referencia clínica prioritaria"
        meta = med_meta.get(med_id)
        if meta and meta.get("nombre"):
            return str(meta["nombre"])
        return _humanize_slug(med_id, ("med_",))

    recomendados = [
        PharmacyRecommendedItem(
            medicamento_id=entry["medicamento_id"],
            nombre=_med_name(entry["medicamento_id"]),
            principio_activo=entry["principio_activo"],
            clase_farmacologica=(
                str(med_meta[entry["medicamento_id"]]["clase_farmacologica"])
                if entry["medicamento_id"] in med_meta
                and med_meta[entry["medicamento_id"]].get("clase_farmacologica")
                else None
            ),
            presentacion=(
                str(med_meta[entry["medicamento_id"]]["presentacion"])
                if entry["medicamento_id"] in med_meta
                and med_meta[entry["medicamento_id"]].get("presentacion")
                else None
            ),
            via=entry["via"],
            dosis_referencia=(
                med_meta[entry["medicamento_id"]].get("dosis_referencia")
                if entry["medicamento_id"] in med_meta
                else None
            ),
            dosis_calculada=_dosis(entry["medicamento_id"]),
            fuente_dailymed=(
                med_meta[entry["medicamento_id"]].get("fuente_dailymed")
                if entry["medicamento_id"] in med_meta
                else None
            ),
            regla_id=entry["regla_id"],
        )
        for entry in pharmacy_raw["recomendados"]
    ]

    descartados = [
        PharmacyDiscardedItem(
            medicamento_id=entry["medicamento_id"],
            nombre=_med_name(entry["medicamento_id"]),
            principio_activo=(
                str(med_meta[entry["medicamento_id"]]["principio_activo"])
                if entry["medicamento_id"] in med_meta
                and med_meta[entry["medicamento_id"]].get("principio_activo")
                else None
            ),
            categoria=entry["categoria"],
            dato_paciente=entry["dato_paciente"],
            regla_id=entry["regla_id"],
        )
        for entry in pharmacy_raw["descartados"]
    ]

    alternativas = [
        PharmacyAlternativeItem(
            medicamento_id=entry["medicamento_id"],
            nombre=_med_name(entry["medicamento_id"]),
            principio_activo=entry["principio_activo"],
            clase_farmacologica=(
                str(med_meta[entry["medicamento_id"]]["clase_farmacologica"])
                if entry["medicamento_id"] in med_meta
                and med_meta[entry["medicamento_id"]].get("clase_farmacologica")
                else None
            ),
            presentacion=(
                str(med_meta[entry["medicamento_id"]]["presentacion"])
                if entry["medicamento_id"] in med_meta
                and med_meta[entry["medicamento_id"]].get("presentacion")
                else None
            ),
            via=(
                str(med_meta[entry["medicamento_id"]]["via"])
                if entry["medicamento_id"] in med_meta
                and med_meta[entry["medicamento_id"]].get("via")
                else None
            ),
            dosis_referencia=(
                med_meta[entry["medicamento_id"]].get("dosis_referencia")
                if entry["medicamento_id"] in med_meta
                else None
            ),
            dosis_calculada=_dosis(entry["medicamento_id"]),
            reemplaza_a_medicamento_id=entry["reemplaza_a_medicamento_id"],
            reemplaza_a_nombre=_med_name(entry["reemplaza_a_medicamento_id"]),
            regla_id=entry["regla_id"],
        )
        for entry in pharmacy_raw["alternativas"]
    ]

    return PharmacyReportData(
        estado_farmacia=pharmacy_raw["estado_farmacia"],
        resumen_codigo=pharmacy_raw["resumen_codigo"],
        diagnostico_evaluado=diagnostico_evaluado,
        diagnostico_evaluado_nombre=candidate_names.get(
            diagnostico_evaluado, diagnostico_evaluado
        ),
        origen_diagnostico=origen_diagnostico,
        recomendados=recomendados,
        descartados=descartados,
        alternativas=alternativas,
        reglas_activadas=pharmacy_raw["reglas_activadas"],
    )


def _session_score(
    actions: list[SessionAction],
    case_obj: Case,
    outcome: str | None = None,
) -> Puntuacion:
    """Puntaje de O02 calculado sobre la bitácora de la sesión."""
    visibles_al_inicio = {
        ("reveal_evidence", ev.id) for ev in case_obj.evidences if ev.visible_inicio
    }
    visibles_al_inicio |= {
        ("reveal_risk", rf.id) for rf in case_obj.risk_factors if rf.visible_inicio
    }
    visibles_al_inicio |= {
        ("reveal_statement", st.id) for st in case_obj.statements if st.visible_inicio
    }
    return calcular_puntuacion(
        (
            (act.action_type, act.target_id)
            for act in actions
            if (act.action_type, act.target_id) not in visibles_al_inicio
        ),
        {ev.id: ev.tipo for ev in case_obj.evidences},
        outcome,
    )


def _build_closure_summary(report_obj: SessionReport) -> SessionClosureSummary:
    """Construye el resumen persistido del cierre a partir de session_reports."""
    snapshot = report_obj.closure_snapshot or {}
    return SessionClosureSummary(
        user_diagnosis=report_obj.user_diagnosis,
        user_diagnosis_name=str(
            snapshot.get("user_diagnosis_name") or report_obj.user_diagnosis
        ),
        engine_diagnosis=report_obj.engine_diagnosis,
        engine_diagnosis_name=str(
            snapshot.get("engine_diagnosis_name") or report_obj.engine_diagnosis
        ),
        reference_diagnosis=report_obj.reference_diagnosis,
        reference_diagnosis_name=(
            str(snapshot["reference_diagnosis_name"])
            if snapshot.get("reference_diagnosis_name")
            else report_obj.reference_diagnosis
        ),
        outcome=report_obj.outcome or "parcial",
        clinical_notes=report_obj.clinical_notes,
        referral_required=report_obj.referral_required,
        report_created_at=report_obj.created_at,
    )


def _build_report_response(
    session_obj: SessionModel,
    report_obj: SessionReport,
) -> SessionReportResponse:
    """Reconstruye el informe final leyendo únicamente datos persistidos en PostgreSQL."""
    snapshot: dict[str, Any] = report_obj.closure_snapshot or {}

    raw_eval = snapshot.get("evaluacion_prolog") or []
    evaluacion_prolog = [
        CandidateEvaluationItem.model_validate(item) for item in raw_eval
    ]

    raw_bitacora = snapshot.get("bitacora") or []
    bitacora = [
        SessionActionLogItem.model_validate(item) for item in raw_bitacora
    ]

    started_at = clock.ensure_utc(session_obj.started_at)
    finished_at = clock.ensure_utc(session_obj.finished_at or report_obj.created_at)
    duration_seconds = (
        session_obj.duration_seconds
        if session_obj.duration_seconds is not None
        else clock.compute_duration_seconds(started_at, finished_at)
    )
    actions_count = int(snapshot.get("actions_count", len(bitacora)))
    difficulty = _normalize_difficulty(
        str(snapshot.get("difficulty") or session_obj.difficulty)
    )

    prob_breakdown = (
        report_obj.probability_breakdown
        if isinstance(report_obj.probability_breakdown, dict)
        else {"detalle": report_obj.probability_breakdown}
    )

    return SessionReportResponse(
        report_id=report_obj.id,
        session_id=session_obj.id,
        case_id=session_obj.case_id,
        case_title=str(snapshot.get("case_title") or session_obj.case_id),
        motivo_consulta=str(snapshot.get("motivo_consulta") or ""),
        status="closed",
        difficulty=difficulty,
        hints_limit=int(snapshot.get("hints_limit", session_obj.hints_limit)),
        hints_used=int(snapshot.get("hints_used", session_obj.hints_used)),
        started_at=started_at,
        finished_at=finished_at,
        duration_seconds=duration_seconds,
        server_now=finished_at,
        actions_count=actions_count,
        user_diagnosis=report_obj.user_diagnosis,
        user_diagnosis_name=str(
            snapshot.get("user_diagnosis_name") or report_obj.user_diagnosis
        ),
        engine_diagnosis=report_obj.engine_diagnosis,
        engine_diagnosis_name=str(
            snapshot.get("engine_diagnosis_name") or report_obj.engine_diagnosis
        ),
        reference_diagnosis=report_obj.reference_diagnosis,
        reference_diagnosis_name=(
            str(snapshot["reference_diagnosis_name"])
            if snapshot.get("reference_diagnosis_name")
            else report_obj.reference_diagnosis
        ),
        outcome=report_obj.outcome or "parcial",
        clinical_notes=report_obj.clinical_notes,
        referral_required=report_obj.referral_required,
        alarmas=[AlarmItem.model_validate(a) for a in snapshot.get("alarmas") or []],
        complicaciones=[
            ComplicationItem.model_validate(c)
            for c in snapshot.get("complicaciones") or []
        ],
        diagnostico_prolog=(
            DiagnosticoPrologSummary.model_validate(snapshot["diagnostico_prolog"])
            if isinstance(snapshot.get("diagnostico_prolog"), dict)
            else None
        ),
        contradicciones=[
            ContradictionItem.model_validate(c)
            for c in snapshot.get("contradicciones") or []
        ],
        farmacia=(
            PharmacyReportData.model_validate(snapshot["farmacia"])
            if isinstance(snapshot.get("farmacia"), dict)
            else None
        ),
        puntuacion=(
            SessionScore.model_validate(snapshot["puntuacion"])
            if snapshot.get("puntuacion")
            else None
        ),
        activated_rules=[str(rule) for rule in (report_obj.activated_rules or [])],
        probability_breakdown=prob_breakdown,
        recommended_treatments=list(report_obj.recommended_treatments or []),
        discarded_medications=list(report_obj.discarded_medications or []),
        evaluacion_prolog=evaluacion_prolog,
        bitacora=bitacora,
        created_at=report_obj.created_at,
    )


def _build_session_detail(
    session_obj: SessionModel,
    case_obj: Case,
) -> SessionDetailResponse:
    """Ensambla el payload seguro de sesión y ejecuta la inferencia en SWI-Prolog."""
    ordered_actions = sorted(
        session_obj.actions,
        key=lambda act: (act.sequence_order, act.created_at),
    )

    (
        revealed_ev_ids,
        revealed_ant_ids,
        revealed_dec_ids,
        revealed_for_prolog_evs,
        revealed_for_prolog_ants,
        revealed_for_prolog_decs,
    ) = _extract_revealed_context(case_obj, ordered_actions)

    sorted_evidences = sorted(
        case_obj.evidences,
        key=lambda ev: (ev.orden_temporal, ev.id),
    )
    sorted_risks = sorted(case_obj.risk_factors, key=lambda rf: rf.id)
    sorted_statements = sorted(case_obj.statements, key=lambda st: st.id)

    evidence_by_id = {ev.id: ev for ev in sorted_evidences}
    risk_by_id = {rf.id: rf for rf in sorted_risks}
    statement_by_id = {st.id: st for st in sorted_statements}

    sintoma_items = []
    signo_items = []
    prueba_items = []

    for ev in sorted_evidences:
        label = _build_action_label(ev.tipo, ev.id)
        if ev.id in revealed_ev_ids:
            item = RevealedEvidenceItem(
                id=ev.id,
                categoria=ev.tipo,
                etiqueta_accion=label,
                descripcion=ev.descripcion,
                resultado=ev.resultado,
                valor_medido=ev.valor_medido,
                unidad=ev.unidad,
                dia_inicio=ev.dia_inicio,
                orden_temporal=ev.orden_temporal,
                es_alarma=ev.es_alarma,
            )
        else:
            item = HiddenClinicalActionItem(
                id=ev.id,
                categoria=ev.tipo,
                action_type="revelar_evidencia",
                etiqueta_accion=label,
            )

        if ev.tipo == "sintoma":
            sintoma_items.append(item)
        elif ev.tipo == "signo":
            signo_items.append(item)
        else:
            prueba_items.append(item)

    antecedente_items = []
    for rf in sorted_risks:
        label = _build_action_label("antecedente", rf.id)
        if rf.id in revealed_ant_ids:
            antecedente_items.append(
                RevealedRiskItem(
                    id=rf.id,
                    subcategoria=rf.categoria,
                    etiqueta_accion=label,
                    descripcion=rf.descripcion,
                    valor=rf.valor,
                )
            )
        else:
            antecedente_items.append(
                HiddenClinicalActionItem(
                    id=rf.id,
                    categoria="antecedente",
                    action_type="revelar_antecedente",
                    etiqueta_accion=label,
                )
            )

    declaracion_items = []
    for st in sorted_statements:
        label = _build_action_label("declaracion", st.id, fuente=st.fuente)
        if st.id in revealed_dec_ids:
            declaracion_items.append(
                RevealedStatementItem(
                    id=st.id,
                    etiqueta_accion=label,
                    fuente=st.fuente,
                    texto=st.texto,
                    momento_temporal=st.momento_temporal,
                    ref_concepto=st.ref_concepto,
                    valor_declarado=st.valor_declarado,
                )
            )
        else:
            declaracion_items.append(
                HiddenStatementActionItem(
                    id=st.id,
                    etiqueta_accion=label,
                    fuente=st.fuente,
                )
            )

    evaluacion_prolog, diagnostico_prolog = _evaluate_candidates_and_diagnosis(
        case_obj=case_obj,
        prolog_session_token=str(session_obj.id),
        revealed_evs=revealed_for_prolog_evs,
        revealed_ants=revealed_for_prolog_ants,
    )
    contradicciones = prolog_engine.detectar_contradicciones(
        case_id=case_obj.id,
        session_id=str(session_obj.id),
        declaraciones_reveladas=revealed_for_prolog_decs,
        evidencias_reveladas=revealed_for_prolog_evs,
    )
    alarmas_eval = prolog_engine.evaluar_alarmas(
        case_id=case_obj.id,
        session_id=str(session_obj.id),
        evidencias_reveladas=revealed_for_prolog_evs,
    )
    linea_temporal = _build_linea_temporal(
        case_obj=case_obj,
        revealed_ev_ids=revealed_ev_ids,
        revealed_dec_ids=revealed_dec_ids,
    )

    bitacora: list[SessionActionLogItem] = []
    for act in ordered_actions:
        api_type = DB_TO_API_ACTION.get(act.action_type)
        if api_type is None:
            continue
        bitacora.append(
            _build_log_item(
                act=act,
                api_type=api_type,
                evidence_by_id=evidence_by_id,
                risk_by_id=risk_by_id,
                statement_by_id=statement_by_id,
            )
        )

    patient = case_obj.patient
    normalized_diff = _normalize_difficulty(session_obj.difficulty)
    resumen_cierre = (
        _build_closure_summary(session_obj.report)
        if session_obj.status == "closed" and session_obj.report is not None
        else None
    )
    stored_score = (
        (session_obj.report.closure_snapshot or {}).get("puntuacion")
        if resumen_cierre is not None and session_obj.report is not None
        else None
    )
    if stored_score:
        puntuacion = SessionScore.model_validate(stored_score)
    elif resumen_cierre is not None:
        # Informes previos a O02: puntaje con el resultado ya guardado.
        puntuacion = SessionScore(
            **_session_score(ordered_actions, case_obj, resumen_cierre.outcome).as_dict()
        )
    else:
        puntuacion = SessionScore(**_session_score(ordered_actions, case_obj).as_dict())

    now = clock.utcnow()
    started_at = clock.ensure_utc(session_obj.started_at)
    finished_at = (
        clock.ensure_utc(session_obj.finished_at)
        if session_obj.finished_at is not None
        else None
    )
    if session_obj.status == "closed":
        duration_seconds = (
            session_obj.duration_seconds
            if session_obj.duration_seconds is not None
            else clock.compute_duration_seconds(started_at, finished_at or now, now=now)
        )
    else:
        duration_seconds = clock.compute_duration_seconds(started_at, None, now=now)

    return SessionDetailResponse(
        id=session_obj.id,
        round_id=session_obj.round_id,
        case_id=case_obj.id,
        case_title=case_obj.titulo,
        motivo_consulta=case_obj.motivo_consulta,
        status=session_obj.status,
        difficulty=normalized_diff,
        hints_limit=session_obj.hints_limit,
        hints_used=session_obj.hints_used,
        actions_count=len(bitacora),
        has_report=session_obj.report is not None,
        started_at=started_at,
        finished_at=finished_at,
        duration_seconds=duration_seconds,
        server_now=now,
        paciente=PatientPublicInfo(
            edad_anios=patient.edad_anios,
            peso_kg=patient.peso_kg,
            sexo=patient.sexo,
            embarazo=patient.embarazo,
            motivo_consulta=case_obj.motivo_consulta,
        ),
        acciones_disponibles=GroupedActionsCatalog(
            sintoma=sintoma_items,
            signo=signo_items,
            prueba=prueba_items,
            antecedente=antecedente_items,
            declaracion=declaracion_items,
        ),
        evaluacion_prolog=evaluacion_prolog,
        diagnostico_prolog=diagnostico_prolog,
        contradicciones=[ContradictionItem(**item) for item in contradicciones],
        requiere_referencia=alarmas_eval["requiere_referencia"],
        alarmas=[AlarmItem(**item) for item in alarmas_eval["alarmas"]],
        complicaciones=[
            ComplicationItem(**item) for item in alarmas_eval["complicaciones"]
        ],
        puntuacion=puntuacion,
        linea_temporal=linea_temporal,
        bitacora=bitacora,
        resumen_cierre=resumen_cierre,
    )


@router.get("", response_model=SessionListResponse)
def list_sessions(
    case_id: str | None = Query(default=None),
    status_filter: SessionStatus | None = Query(default=None, alias="status"),
    db: OrmSession = Depends(get_db),
) -> SessionListResponse:
    """Lista sesiones ordenadas de la más reciente a la más antigua sin filtrar datos ocultos."""
    stmt = (
        select(SessionModel)
        .options(selectinload(SessionModel.report))
        .order_by(SessionModel.started_at.desc(), SessionModel.id.desc())
    )
    if case_id is not None and case_id.strip():
        stmt = stmt.where(SessionModel.case_id == case_id.strip())
    if status_filter is not None:
        stmt = stmt.where(SessionModel.status == status_filter)

    sessions = list(db.scalars(stmt).all())
    if not sessions:
        return SessionListResponse(items=[], total=0)

    case_ids = list({sess.case_id for sess in sessions})
    session_ids = [sess.id for sess in sessions]

    case_titles_rows = db.execute(
        select(Case.id, Case.titulo).where(Case.id.in_(case_ids))
    ).all()
    case_titles_by_id = {cid: title for cid, title in case_titles_rows}

    action_counts_rows = db.execute(
        select(SessionAction.session_id, func.count(SessionAction.id))
        .where(
            SessionAction.session_id.in_(session_ids),
            SessionAction.action_type.in_(DB_TO_API_ACTION),
        )
        .group_by(SessionAction.session_id)
    ).all()
    actions_count_by_session = {sid: int(cnt) for sid, cnt in action_counts_rows}

    now = clock.utcnow()
    items: list[SessionListItem] = []
    for sess in sessions:
        report = sess.report
        is_closed_with_report = sess.status == "closed" and report is not None
        snapshot = report.closure_snapshot if is_closed_with_report and report else {}
        case_title = str(
            snapshot.get("case_title")
            or case_titles_by_id.get(sess.case_id, sess.case_id)
        )
        actions_count = (
            int(snapshot["actions_count"])
            if is_closed_with_report and "actions_count" in snapshot
            else actions_count_by_session.get(sess.id, 0)
        )
        sess_started_at = clock.ensure_utc(sess.started_at)
        sess_finished_at = (
            clock.ensure_utc(sess.finished_at) if sess.finished_at is not None else None
        )
        if sess.status == "closed":
            sess_duration = (
                sess.duration_seconds
                if sess.duration_seconds is not None
                else clock.compute_duration_seconds(
                    sess_started_at, sess_finished_at or now, now=now
                )
            )
        else:
            sess_duration = clock.compute_duration_seconds(
                sess_started_at, None, now=now
            )

        items.append(
            SessionListItem(
                id=sess.id,
                round_id=sess.round_id,
                case_id=sess.case_id,
                case_title=case_title,
                status=sess.status,
                difficulty=_normalize_difficulty(sess.difficulty),
                started_at=sess_started_at,
                finished_at=sess_finished_at,
                duration_seconds=sess_duration,
                server_now=now,
                actions_count=actions_count,
                hints_used=sess.hints_used,
                hints_limit=sess.hints_limit,
                has_report=is_closed_with_report,
                user_diagnosis=report.user_diagnosis if is_closed_with_report and report else None,
                user_diagnosis_name=(
                    str(snapshot.get("user_diagnosis_name") or report.user_diagnosis)
                    if is_closed_with_report and report
                    else None
                ),
                engine_diagnosis=(
                    report.engine_diagnosis if is_closed_with_report and report else None
                ),
                engine_diagnosis_name=(
                    str(snapshot.get("engine_diagnosis_name") or report.engine_diagnosis)
                    if is_closed_with_report and report
                    else None
                ),
                outcome=report.outcome if is_closed_with_report and report else None,
                clinical_notes=(
                    report.clinical_notes if is_closed_with_report and report else None
                ),
                score=float(sess.score) if sess.score is not None else None,
            )
        )

    return SessionListResponse(items=items, total=len(items), server_now=now)


@router.post(
    "",
    response_model=SessionDetailResponse,
    status_code=http_status.HTTP_201_CREATED,
)
def create_session(
    payload: SessionCreateRequest,
    db: OrmSession = Depends(get_db),
) -> SessionDetailResponse:
    """Inicia una sesión clínica aislada sobre un caso activo."""
    case_obj = db.scalar(
        select(Case)
        .options(
            selectinload(Case.patient),
            selectinload(Case.candidates),
            selectinload(Case.evidences),
            selectinload(Case.risk_factors),
            selectinload(Case.statements),
        )
        .where(Case.id == payload.case_id, Case.activo.is_(True))
    )
    if case_obj is None or case_obj.patient is None:
        raise HTTPException(
            status_code=http_status.HTTP_404_NOT_FOUND,
            detail="Caso clínico no encontrado o inactivo.",
        )

    if payload.round_id is not None:
        # Bloquea la ronda para que no se cierre mientras se agrega la sesión.
        ronda = db.scalar(
            select(MulticaseRound)
            .where(MulticaseRound.id == payload.round_id)
            .with_for_update()
        )
        if ronda is None:
            raise HTTPException(
                status_code=http_status.HTTP_404_NOT_FOUND,
                detail="Ronda multicaso no encontrada.",
            )
        if ronda.status != "open":
            raise HTTPException(
                status_code=http_status.HTTP_409_CONFLICT,
                detail="La ronda multicaso ya está cerrada.",
            )

    session_obj = SessionModel(
        case_id=case_obj.id,
        round_id=payload.round_id,
        difficulty=payload.difficulty,
        hints_limit=DIFFICULTY_HINTS_LIMIT[payload.difficulty],
        hints_used=0,
        status="open",
        started_at=clock.utcnow(),
    )
    db.add(session_obj)
    db.commit()
    db.refresh(session_obj)
    session_obj.actions = []
    session_obj.report = None

    return _build_session_detail(session_obj, case_obj)


@router.get("/{session_id}", response_model=SessionDetailResponse)
def get_session(
    session_id: UUID,
    db: OrmSession = Depends(get_db),
) -> SessionDetailResponse:
    """Devuelve el estado vigente de la sesión, catálogo seguro y evaluación Prolog."""
    db.expire_all()
    session_obj, case_obj = _load_session_with_case(db, session_id)
    return _build_session_detail(session_obj, case_obj)


@router.post("/{session_id}/hint", response_model=SessionHintResponse)
def request_session_hint(
    session_id: UUID,
    payload: SessionHintRequest | None = None,
    db: OrmSession = Depends(get_db),
) -> SessionHintResponse:
    """Consume y registra una pista útil sobre el contexto revelado de esta sesión."""
    db.expire_all()
    session_obj = db.scalar(
        select(SessionModel)
        .options(selectinload(SessionModel.actions))
        .execution_options(populate_existing=True)
        .where(SessionModel.id == session_id)
        .with_for_update()
    )
    if session_obj is None:
        raise HTTPException(
            status_code=http_status.HTTP_404_NOT_FOUND,
            detail="Sesión clínica no encontrada.",
        )
    idempotency_key = payload.idempotency_key if payload is not None else None
    if idempotency_key is not None:
        saved_request = db.scalar(
            select(SessionAction).where(
                SessionAction.session_id == session_obj.id,
                SessionAction.action_type == "request_hint",
                SessionAction.idempotency_key == idempotency_key,
            )
        )
        if saved_request is not None:
            if saved_request.response_payload is None:
                raise RuntimeError("La solicitud de pista no tiene respuesta persistida.")
            return SessionHintResponse.model_validate(saved_request.response_payload)
    if session_obj.status != "open":
        raise HTTPException(
            status_code=http_status.HTTP_409_CONFLICT,
            detail="La sesión está cerrada y no admite nuevas consultas.",
        )
    case_obj = _load_case_complete(db, session_obj.case_id)

    ordered_actions = sorted(
        session_obj.actions,
        key=lambda act: (act.sequence_order, act.created_at),
    )
    hints_used = sum(act.action_type == "request_hint" for act in ordered_actions)
    if session_obj.hints_used != hints_used:
        raise RuntimeError(
            "El contador de pistas no coincide con la bitácora de la sesión."
        )

    def build_response(
        *,
        estado_pista: Literal[
            "pista_disponible", "cupo_agotado", "sin_acciones_pendientes"
        ],
        tipo_pista: Literal[
            "orientacion", "accion_sugerida", "sin_pista_disponible"
        ],
        numero_pista: int | None,
        regla_id: str,
        mensaje: str,
        accion_sugerida: HintSuggestedAction | None = None,
    ) -> SessionHintResponse:
        return SessionHintResponse(
            session_id=session_obj.id,
            estado_pista=estado_pista,
            tipo_pista=tipo_pista,
            numero_pista=numero_pista,
            hints_used=hints_used if numero_pista is None else numero_pista,
            hints_limit=session_obj.hints_limit,
            hints_remaining=max(
                0,
                session_obj.hints_limit
                - (hints_used if numero_pista is None else numero_pista),
            ),
            objetivo_sugerido=(
                accion_sugerida.target_id if accion_sugerida is not None else None
            ),
            regla_id=regla_id,
            mensaje=mensaje,
            accion_sugerida=accion_sugerida,
            puntuacion=SessionScore(
                **_session_score(ordered_actions, case_obj).as_dict()
            ),
        )

    if hints_used >= session_obj.hints_limit:
        return build_response(
            estado_pista="cupo_agotado",
            tipo_pista="sin_pista_disponible",
            numero_pista=None,
            regla_id="r_pista_cupo_agotado",
            mensaje="Agotaste el cupo de pistas de esta sesión.",
        )

    (
        revealed_ev_ids,
        revealed_ant_ids,
        revealed_dec_ids,
        revealed_evs,
        revealed_ants,
        revealed_decs,
    ) = _extract_revealed_context(case_obj, ordered_actions)
    suggestion = prolog_engine.sugerir_pista(
        case_id=case_obj.id,
        session_id=str(session_obj.id),
        difficulty=_normalize_difficulty(session_obj.difficulty),
        numero_pista=hints_used + 1,
        evidencias_reveladas=revealed_evs,
        antecedentes_revelados=revealed_ants,
        declaraciones_reveladas=revealed_decs,
    )

    tipo_pista = suggestion["tipo_pista"]
    accion_sugerida: HintSuggestedAction | None = None
    if tipo_pista == "accion_sugerida":
        objetivo = suggestion["objetivo_sugerido"]
        evidence = next(
            (
                item
                for item in case_obj.evidences
                if item.id == objetivo and item.id not in revealed_ev_ids
            ),
            None,
        )
        risk = next(
            (
                item
                for item in case_obj.risk_factors
                if item.id == objetivo and item.id not in revealed_ant_ids
            ),
            None,
        )
        statement = next(
            (
                item
                for item in case_obj.statements
                if item.id == objetivo and item.id not in revealed_dec_ids
            ),
            None,
        )
        if evidence is not None:
            action_type: ActionInputType = "revelar_evidencia"
            category: ActionCategory = evidence.tipo
            fuente = None
        elif risk is not None:
            action_type = "revelar_antecedente"
            category = "antecedente"
            fuente = None
        elif statement is not None:
            action_type = "revelar_declaracion"
            category = "declaracion"
            fuente = statement.fuente
        else:
            tipo_pista = "sin_pista_disponible"
            objetivo = ""
            suggestion = {
                **suggestion,
                "regla_id": "r_pista_sin_disponible",
                "mensaje": "No hay acciones pendientes para esta sesión.",
            }
        if tipo_pista == "accion_sugerida":
            accion_sugerida = HintSuggestedAction(
                action_type=action_type,
                target_id=objetivo,
                etiqueta_accion=_build_action_label(
                    category, objetivo, fuente=fuente
                ),
            )
    elif tipo_pista not in {"orientacion", "sin_pista_disponible"}:
        raise RuntimeError(f"Tipo de pista desconocido: {tipo_pista}")

    if tipo_pista == "sin_pista_disponible":
        return build_response(
            estado_pista="sin_acciones_pendientes",
            tipo_pista="sin_pista_disponible",
            numero_pista=None,
            regla_id=suggestion["regla_id"],
            mensaje=suggestion["mensaje"],
        )

    numero_pista = hints_used + 1
    max_order = db.scalar(
        select(func.coalesce(func.max(SessionAction.sequence_order), 0)).where(
            SessionAction.session_id == session_obj.id
        )
    )
    hint_action = SessionAction(
        session_id=session_obj.id,
        action_type="request_hint",
        target_id=f"pista_{numero_pista}",
        idempotency_key=idempotency_key,
        sequence_order=int(max_order or 0) + 1,
    )
    session_obj.hints_used = numero_pista
    try:
        db.add(hint_action)
        ordered_actions.append(hint_action)
        hint_response = build_response(
            estado_pista="pista_disponible",
            tipo_pista=tipo_pista,
            numero_pista=numero_pista,
            regla_id=suggestion["regla_id"],
            mensaje=suggestion["mensaje"],
            accion_sugerida=accion_sugerida,
        )
        hint_action.response_payload = hint_response.model_dump(mode="json")
        db.commit()
        db.refresh(hint_action)
    except Exception:
        db.rollback()
        raise

    return hint_response


@router.get("/{session_id}/actions", response_model=SessionActionsListResponse)
def list_session_actions(
    session_id: UUID,
    db: OrmSession = Depends(get_db),
) -> SessionActionsListResponse:
    """Devuelve la bitácora ordenada por sequence_order ASC y conteo exacto."""
    db.expire_all()
    session_obj, case_obj = _load_session_with_case(db, session_id)
    ordered_actions = sorted(
        session_obj.actions,
        key=lambda act: (act.sequence_order, act.created_at),
    )

    evidence_by_id = {ev.id: ev for ev in case_obj.evidences}
    risk_by_id = {rf.id: rf for rf in case_obj.risk_factors}
    statement_by_id = {st.id: st for st in case_obj.statements}

    actions: list[SessionActionLogItem] = []
    for act in ordered_actions:
        api_type = DB_TO_API_ACTION.get(act.action_type)
        if api_type is None:
            continue
        actions.append(
            _build_log_item(
                act=act,
                api_type=api_type,
                evidence_by_id=evidence_by_id,
                risk_by_id=risk_by_id,
                statement_by_id=statement_by_id,
            )
        )

    now = clock.utcnow()
    duration_seconds = session_obj.duration_seconds
    if (
        duration_seconds is None
        and session_obj.status == "closed"
        and session_obj.finished_at is not None
    ):
        duration_seconds = clock.compute_duration_seconds(
            session_obj.started_at, session_obj.finished_at, now=now
        )

    return SessionActionsListResponse(
        session_id=session_obj.id,
        case_id=session_obj.case_id,
        status=session_obj.status,
        started_at=clock.ensure_utc(session_obj.started_at),
        finished_at=(
            clock.ensure_utc(session_obj.finished_at)
            if session_obj.finished_at is not None
            else None
        ),
        duration_seconds=duration_seconds,
        server_now=now,
        actions_count=len(actions),
        actions=actions,
    )


@router.post(
    "/{session_id}/actions",
    response_model=SessionActionExecutionResponse,
)
def reveal_session_action(
    session_id: UUID,
    payload: SessionActionCreateRequest,
    db: OrmSession = Depends(get_db),
) -> SessionActionExecutionResponse:
    """Revela un elemento clínico de forma atómica, serializada e idempotente."""
    db.expire_all()
    locked_session = db.scalar(
        select(SessionModel)
        .where(SessionModel.id == session_id)
        .with_for_update()
    )
    if locked_session is None:
        raise HTTPException(
            status_code=http_status.HTTP_404_NOT_FOUND,
            detail="Sesión clínica no encontrada.",
        )

    if locked_session.status != "open":
        raise HTTPException(
            status_code=http_status.HTTP_409_CONFLICT,
            detail="La sesión ya se encuentra cerrada y no admite nuevas acciones.",
        )

    case_id = locked_session.case_id
    db_action_type = API_TO_DB_ACTION[payload.action_type]
    target_exists = False
    visible_by_default = False

    if db_action_type == "reveal_evidence":
        ev = db.scalar(
            select(Evidence).where(
                Evidence.case_id == case_id,
                Evidence.id == payload.target_id,
            )
        )
        if ev is not None:
            target_exists = True
            visible_by_default = ev.visible_inicio
    elif db_action_type == "reveal_risk":
        rf = db.scalar(
            select(RiskFactor).where(
                RiskFactor.case_id == case_id,
                RiskFactor.id == payload.target_id,
            )
        )
        if rf is not None:
            target_exists = True
            visible_by_default = rf.visible_inicio
    else:
        st = db.scalar(
            select(Statement).where(
                Statement.case_id == case_id,
                Statement.id == payload.target_id,
            )
        )
        if st is not None:
            target_exists = True
            visible_by_default = st.visible_inicio

    if not target_exists:
        raise HTTPException(
            status_code=http_status.HTTP_404_NOT_FOUND,
            detail="El elemento clínico solicitado no pertenece a este caso.",
        )

    existing_action = db.scalar(
        select(SessionAction).where(
            SessionAction.session_id == locked_session.id,
            SessionAction.action_type == db_action_type,
            SessionAction.target_id == payload.target_id,
        )
    )

    already_revealed = existing_action is not None or visible_by_default
    if existing_action is None:
        max_order = db.scalar(
            select(func.coalesce(func.max(SessionAction.sequence_order), 0)).where(
                SessionAction.session_id == locked_session.id
            )
        )
        next_order = int(max_order or 0) + 1
        new_action = SessionAction(
            session_id=locked_session.id,
            action_type=db_action_type,
            target_id=payload.target_id,
            sequence_order=next_order,
        )
        try:
            db.add(new_action)
            db.commit()
            db.refresh(new_action)
            recorded_action = new_action
        except IntegrityError:
            db.rollback()
            recorded_action = db.scalar(
                select(SessionAction).where(
                    SessionAction.session_id == session_id,
                    SessionAction.action_type == db_action_type,
                    SessionAction.target_id == payload.target_id,
                )
            )
            if recorded_action is None:
                raise
            already_revealed = True
    else:
        recorded_action = existing_action
        db.commit()

    db.expire_all()
    session_obj, case_obj = _load_session_with_case(db, session_id)
    detail = _build_session_detail(session_obj, case_obj)
    evidence_by_id = {ev.id: ev for ev in case_obj.evidences}
    risk_by_id = {rf.id: rf for rf in case_obj.risk_factors}
    statement_by_id = {st.id: st for st in case_obj.statements}
    action_log = _build_log_item(
        act=recorded_action,
        api_type=payload.action_type,
        evidence_by_id=evidence_by_id,
        risk_by_id=risk_by_id,
        statement_by_id=statement_by_id,
    )

    return SessionActionExecutionResponse(
        already_revealed=already_revealed,
        action=action_log,
        session=detail,
    )


@router.post("/{session_id}/finish", response_model=FinishSessionResponse)
def finish_session(
    session_id: UUID,
    payload: FinishSessionRequest,
    db: OrmSession = Depends(get_db),
) -> FinishSessionResponse:
    """Cierra atómicamente la sesión, evalúa con SWI-Prolog y persiste el informe inmutable."""
    db.expire_all()
    locked_session = db.scalar(
        select(SessionModel)
        .where(SessionModel.id == session_id)
        .with_for_update()
    )
    if locked_session is None:
        raise HTTPException(
            status_code=http_status.HTTP_404_NOT_FOUND,
            detail="Sesión clínica no encontrada.",
        )

    case_obj = _load_case_complete(db, locked_session.case_id)
    sorted_candidates = sorted(case_obj.candidates, key=lambda cand: cand.id)
    candidate_names = {cand.id: cand.nombre for cand in sorted_candidates}

    if payload.user_diagnosis not in candidate_names:
        raise HTTPException(
            status_code=http_status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=(
                f"El diagnóstico '{payload.user_diagnosis}' no pertenece a las "
                f"candidatas del caso '{case_obj.id}'."
            ),
        )

    existing_report = db.scalar(
        select(SessionReport).where(SessionReport.session_id == locked_session.id)
    )
    if locked_session.status == "closed" and existing_report is not None:
        db.commit()
        return FinishSessionResponse(
            already_closed=True,
            report=_build_report_response(locked_session, existing_report),
            server_now=clock.utcnow(),
        )

    ordered_actions = list(
        db.scalars(
            select(SessionAction)
            .where(SessionAction.session_id == locked_session.id)
            .order_by(SessionAction.sequence_order.asc(), SessionAction.created_at.asc())
        ).all()
    )
    actions_count = sum(act.action_type in DB_TO_API_ACTION for act in ordered_actions)

    started_at = clock.ensure_utc(locked_session.started_at)
    finished_at = (
        clock.ensure_utc(locked_session.finished_at)
        if locked_session.status == "closed" and locked_session.finished_at is not None
        else clock.utcnow()
    )
    duration_seconds = (
        locked_session.duration_seconds
        if locked_session.status == "closed" and locked_session.duration_seconds is not None
        else clock.compute_duration_seconds(started_at, finished_at)
    )

    (
        revealed_ev_ids,
        _revealed_ant_ids,
        _revealed_dec_ids,
        revealed_for_prolog_evs,
        revealed_for_prolog_ants,
        revealed_for_prolog_decs,
    ) = _extract_revealed_context(case_obj, ordered_actions)

    evaluacion_prolog, diagnostico_prolog = _evaluate_candidates_and_diagnosis(
        case_obj=case_obj,
        prolog_session_token=str(locked_session.id),
        revealed_evs=revealed_for_prolog_evs,
        revealed_ants=revealed_for_prolog_ants,
    )
    engine_diagnosis, engine_diagnosis_name = _pick_primary_engine_diagnosis(
        evaluacion_prolog
    )

    sorted_evidences = sorted(
        case_obj.evidences,
        key=lambda ev: (ev.orden_temporal, ev.id),
    )
    sorted_risks = sorted(case_obj.risk_factors, key=lambda rf: rf.id)
    sorted_statements = sorted(case_obj.statements, key=lambda st: st.id)

    full_case_evaluacion = _evaluate_candidates_for_session(
        case_obj=case_obj,
        prolog_session_token=f"ref_{locked_session.id}",
        revealed_evs=[
            RevealedEvidence(id=ev.id, valor=ev.resultado) for ev in sorted_evidences
        ],
        revealed_ants=[
            RevealedAntecedent(id=rf.id, valor=rf.valor) for rf in sorted_risks
        ],
    )
    reference_diagnosis, reference_diagnosis_name = _pick_primary_engine_diagnosis(
        full_case_evaluacion
    )
    if reference_diagnosis == "evidencia_insuficiente":
        reference_diagnosis_name = "Sin confirmación en SWI-Prolog"
        outcome = (
            "parcial"
            if payload.user_diagnosis == engine_diagnosis
            else "evidencia_insuficiente"
        )
    elif (
        payload.user_diagnosis == reference_diagnosis
        and engine_diagnosis == reference_diagnosis
    ):
        outcome = "acierto"
    elif payload.user_diagnosis == reference_diagnosis:
        outcome = "parcial"
    else:
        outcome = "desacierto"

    contradicciones_raw = prolog_engine.detectar_contradicciones(
        case_id=case_obj.id,
        session_id=str(locked_session.id),
        declaraciones_reveladas=revealed_for_prolog_decs,
        evidencias_reveladas=revealed_for_prolog_evs,
    )
    contradicciones_items = [
        ContradictionItem(**item) for item in contradicciones_raw
    ]

    alarmas_eval = prolog_engine.evaluar_alarmas(
        case_id=case_obj.id,
        session_id=str(locked_session.id),
        evidencias_reveladas=revealed_for_prolog_evs,
    )

    farmacia_report = _evaluate_pharmacy_recommendation(
        db=db,
        case_obj=case_obj,
        session_id=locked_session.id,
        candidate_names=candidate_names,
        diagnostico_prolog=diagnostico_prolog,
        user_diagnosis=payload.user_diagnosis,
        alarmas_eval=alarmas_eval,
    )

    activated_rules: list[str] = []
    seen_rules: set[str] = set()
    candidate_rules = [r for item in evaluacion_prolog for r in item.reglas_activadas]
    contradiction_rules = [item.regla_id for item in contradicciones_items]
    alarm_rules = [alarma["regla_id"] for alarma in alarmas_eval["alarmas"]]
    for rule in (
        candidate_rules
        + diagnostico_prolog.reglas_activadas
        + contradiction_rules
        + alarm_rules
        + farmacia_report.reglas_activadas
    ):
        if rule not in seen_rules:
            seen_rules.add(rule)
            activated_rules.append(rule)

    probability_breakdown: dict[str, Any] = {
        "compatible": [c.id for c in evaluacion_prolog if c.estado == "compatible"],
        "descartadas": [c.id for c in evaluacion_prolog if c.estado == "descartada"],
        "evidencia_insuficiente": [
            c.id for c in evaluacion_prolog if c.estado == "evidencia_insuficiente"
        ],
        "detalle_candidatas": [
            {
                "id": c.id,
                "nombre": c.nombre,
                "estado": c.estado,
                "reglas_activadas": c.reglas_activadas,
            }
            for c in evaluacion_prolog
        ],
    }

    evidence_by_id = {ev.id: ev for ev in sorted_evidences}
    risk_by_id = {rf.id: rf for rf in sorted_risks}
    statement_by_id = {st.id: st for st in sorted_statements}
    bitacora_items = [
        _build_log_item(
            act=act,
            api_type=DB_TO_API_ACTION[act.action_type],
            evidence_by_id=evidence_by_id,
            risk_by_id=risk_by_id,
            statement_by_id=statement_by_id,
        )
        for act in ordered_actions
        if act.action_type in DB_TO_API_ACTION
    ]

    normalized_diff = _normalize_difficulty(locked_session.difficulty)
    referral_required = alarmas_eval["requiere_referencia"]
    puntuacion = _session_score(ordered_actions, case_obj, outcome)

    patient = case_obj.patient
    alergias_pos = _extract_positive_patient_atoms(patient.alergias) if patient else []
    cronicas_pos = (
        _extract_positive_patient_atoms(patient.enfermedades_cronicas)
        if patient
        else []
    )
    meds_pos = (
        _extract_positive_patient_atoms(patient.medicamentos_actuales)
        if patient
        else []
    )
    discard_info_by_med = {
        item.medicamento_id: {
            "categoria": item.categoria,
            "dato_paciente": item.dato_paciente,
        }
        for item in farmacia_report.descartados
    }
    closed_graph = build_prolog_session_graph(
        db=db,
        session_obj=locked_session,
        case_obj=case_obj,
        revealed_ev_ids=revealed_ev_ids,
        revealed_for_prolog_evs=revealed_for_prolog_evs,
        revealed_for_prolog_ants=revealed_for_prolog_ants,
        alergias_pos=alergias_pos,
        cronicas_pos=cronicas_pos,
        meds_pos=meds_pos,
        status_override="closed",
        alarmas_override=alarmas_eval["alarmas"],
        diagnostico_objetivo_override=(
            farmacia_report.diagnostico_evaluado or engine_diagnosis
        ),
        incluir_farmacia_override=True,
        discard_info_override=discard_info_by_med,
    )

    closure_snapshot: dict[str, Any] = {
        "case_title": case_obj.titulo,
        "motivo_consulta": case_obj.motivo_consulta,
        "user_diagnosis_name": candidate_names[payload.user_diagnosis],
        "engine_diagnosis_name": engine_diagnosis_name,
        "reference_diagnosis_name": reference_diagnosis_name,
        "actions_count": actions_count,
        "hints_used": locked_session.hints_used,
        "hints_limit": locked_session.hints_limit,
        "difficulty": normalized_diff,
        "evaluacion_prolog": [c.model_dump(mode="json") for c in evaluacion_prolog],
        "diagnostico_prolog": diagnostico_prolog.model_dump(mode="json"),
        "contradicciones": [c.model_dump(mode="json") for c in contradicciones_items],
        "bitacora": [b.model_dump(mode="json") for b in bitacora_items],
        "alarmas": alarmas_eval["alarmas"],
        "complicaciones": alarmas_eval["complicaciones"],
        "farmacia": farmacia_report.model_dump(mode="json"),
        "puntuacion": puntuacion.as_dict(),
        "grafo_clinico": closed_graph.model_dump(mode="json"),
    }

    locked_session.status = "closed"
    locked_session.finished_at = finished_at
    locked_session.duration_seconds = duration_seconds
    locked_session.score = puntuacion.puntaje

    report_obj = SessionReport(
        session_id=locked_session.id,
        user_diagnosis=payload.user_diagnosis,
        engine_diagnosis=engine_diagnosis,
        reference_diagnosis=reference_diagnosis,
        outcome=outcome,
        clinical_notes=payload.clinical_notes,
        probability_breakdown=probability_breakdown,
        activated_rules=activated_rules,
        recommended_treatments=[
            item.model_dump(mode="json") for item in farmacia_report.recomendados
        ],
        discarded_medications=[
            item.model_dump(mode="json") for item in farmacia_report.descartados
        ],
        closure_snapshot=closure_snapshot,
        referral_required=referral_required,
    )
    db.add(report_obj)
    db.commit()
    db.refresh(locked_session)
    db.refresh(report_obj)

    return FinishSessionResponse(
        already_closed=False,
        report=_build_report_response(locked_session, report_obj),
        server_now=finished_at,
    )


@router.get("/{session_id}/report", response_model=SessionReportResponse)
def get_session_report(
    session_id: UUID,
    db: OrmSession = Depends(get_db),
) -> SessionReportResponse:
    """Devuelve el informe final inmutable persistido en PostgreSQL para una sesión cerrada."""
    db.expire_all()
    session_obj = db.scalar(
        select(SessionModel)
        .options(selectinload(SessionModel.report))
        .execution_options(populate_existing=True)
        .where(SessionModel.id == session_id)
    )
    if session_obj is None:
        raise HTTPException(
            status_code=http_status.HTTP_404_NOT_FOUND,
            detail="Sesión clínica no encontrada.",
        )

    if session_obj.status != "closed" or session_obj.report is None:
        raise HTTPException(
            status_code=http_status.HTTP_409_CONFLICT,
            detail="La sesión aún está abierta; finaliza la consulta para generar y consultar la resolución.",
        )

    return _build_report_response(session_obj, session_obj.report)
