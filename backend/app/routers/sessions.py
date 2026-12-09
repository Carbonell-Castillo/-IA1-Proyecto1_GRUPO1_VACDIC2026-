"""Router de sesiones clínicas e investigación progresiva con SWI-Prolog."""

from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session as OrmSession, selectinload

from app.db import get_db
from app.models import Case, Evidence, RiskFactor, Session as SessionModel, SessionAction, Statement
from app.schemas.sessions import (
    ActionCategory,
    ActionInputType,
    CandidateEvaluationItem,
    GroupedActionsCatalog,
    HiddenClinicalActionItem,
    HiddenStatementActionItem,
    PatientPublicInfo,
    RevealedEvidenceItem,
    RevealedRiskItem,
    RevealedStatementItem,
    SessionActionCreateRequest,
    SessionActionExecutionResponse,
    SessionActionLogItem,
    SessionCreateRequest,
    SessionDetailResponse,
    SessionDifficulty,
)
from app.services.prolog_engine import (
    RevealedAntecedent,
    RevealedEvidence,
    prolog_engine,
)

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
    return f"Interrogar ({fuente_txt}): {_humanize_slug(item_id, ('dec_',))}"


def _load_session_with_case(db: OrmSession, session_id: UUID) -> tuple[SessionModel, Case]:
    """Carga sesión y caso clínico completo desde PostgreSQL o responde 404."""
    session_obj = db.scalar(
        select(SessionModel)
        .options(selectinload(SessionModel.actions))
        .execution_options(populate_existing=True)
        .where(SessionModel.id == session_id)
    )
    if session_obj is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Sesión clínica no encontrada.",
        )

    case_obj = db.scalar(
        select(Case)
        .options(
            selectinload(Case.patient),
            selectinload(Case.candidates),
            selectinload(Case.evidences),
            selectinload(Case.risk_factors),
            selectinload(Case.statements),
        )
        .where(Case.id == session_obj.case_id)
    )
    if case_obj is None or case_obj.patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="El caso asociado a la sesión no está completo.",
        )
    return session_obj, case_obj


def _build_session_detail(
    session_obj: SessionModel,
    case_obj: Case,
) -> SessionDetailResponse:
    """Ensambla el payload seguro de sesión y ejecuta la inferencia en SWI-Prolog."""
    ordered_actions = sorted(
        session_obj.actions,
        key=lambda act: (act.sequence_order, act.created_at),
    )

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
    sorted_statements = sorted(case_obj.statements, key=lambda st: st.id)
    sorted_candidates = sorted(case_obj.candidates, key=lambda cand: cand.id)

    evidence_by_id = {ev.id: ev for ev in sorted_evidences}
    risk_by_id = {rf.id: rf for rf in sorted_risks}
    statement_by_id = {st.id: st for st in sorted_statements}

    sintoma_items = []
    signo_items = []
    prueba_items = []
    revealed_for_prolog_evs: list[RevealedEvidence] = []

    for ev in sorted_evidences:
        label = _build_action_label(ev.tipo, ev.id)
        is_revealed = ev.id in revealed_ev_ids
        if is_revealed:
            revealed_for_prolog_evs.append(RevealedEvidence(id=ev.id, valor=ev.resultado))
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
    revealed_for_prolog_ants: list[RevealedAntecedent] = []
    for rf in sorted_risks:
        label = _build_action_label("antecedente", rf.id)
        if rf.id in revealed_ant_ids:
            revealed_for_prolog_ants.append(RevealedAntecedent(id=rf.id, valor=rf.valor))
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

    candidate_names = {cand.id: cand.nombre for cand in sorted_candidates}
    prolog_results = prolog_engine.evaluar_sesion_candidatas(
        case_id=case_obj.id,
        session_id=str(session_obj.id),
        candidate_ids=[cand.id for cand in sorted_candidates],
        evidencias_reveladas=revealed_for_prolog_evs,
        antecedentes_revelados=revealed_for_prolog_ants,
    )
    evaluacion_prolog = [
        CandidateEvaluationItem(
            id=row["candidata_id"],
            nombre=candidate_names[row["candidata_id"]],
            estado=row["estado"],
            criterios_cumplidos=row["criterios_cumplidos"],
            criterios_faltantes=row["criterios_faltantes"],
            tiene_criterios_ocultos_pendientes=row[
                "tiene_criterios_ocultos_pendientes"
            ],
            evidencias_soporte=row["evidencias_soporte"],
            reglas_activadas=row["reglas_activadas"],
            motivo=row["motivo"],
            explicacion=row["explicacion"],
        )
        for row in prolog_results
    ]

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
    normalized_diff: SessionDifficulty = (
        session_obj.difficulty
        if session_obj.difficulty in ("facil", "normal", "dificil")
        else "normal"
    )

    return SessionDetailResponse(
        id=session_obj.id,
        case_id=case_obj.id,
        case_title=case_obj.titulo,
        motivo_consulta=case_obj.motivo_consulta,
        status=session_obj.status,
        difficulty=normalized_diff,
        hints_limit=session_obj.hints_limit,
        hints_used=session_obj.hints_used,
        started_at=session_obj.started_at,
        finished_at=session_obj.finished_at,
        duration_seconds=session_obj.duration_seconds,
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
        bitacora=bitacora,
    )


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
        sequence_order=act.sequence_order,
        action_type=api_type,
        target_id=act.target_id,
        categoria=categoria,
        resumen=resumen,
        created_at=act.created_at,
    )


@router.post(
    "",
    response_model=SessionDetailResponse,
    status_code=status.HTTP_201_CREATED,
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
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Caso clínico no encontrado o inactivo.",
        )

    session_obj = SessionModel(
        case_id=case_obj.id,
        difficulty=payload.difficulty,
        hints_limit=DIFFICULTY_HINTS_LIMIT[payload.difficulty],
        hints_used=0,
        status="open",
        started_at=datetime.now(timezone.utc),
    )
    db.add(session_obj)
    db.commit()
    db.refresh(session_obj)
    session_obj.actions = []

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
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Sesión clínica no encontrada.",
        )

    if locked_session.status != "open":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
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
            status_code=status.HTTP_404_NOT_FOUND,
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
