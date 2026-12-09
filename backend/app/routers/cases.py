"""Router público seguro para consultar y filtrar casos clínicos disponibles."""

from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session as OrmSession

from app.db import get_db
from app.models import Case, Session
from app.schemas.cases import (
    CaseListItem,
    CaseListResponse,
    CaseStatus,
    DifficultyFilter,
)

router = APIRouter(prefix="/cases", tags=["cases"])

DIFFICULTY_FILTER_ALIASES: dict[DifficultyFilter, tuple[str, ...]] = {
    "facil": ("facil", "basico"),
    "normal": ("normal", "intermedio"),
    "dificil": ("dificil",),
}


@router.get("", response_model=CaseListResponse)
def list_cases(
    dificultad: DifficultyFilter | None = Query(default=None),
    estado: CaseStatus | None = Query(default=None),
    db: OrmSession = Depends(get_db),
) -> CaseListResponse:
    """Lista casos activos y su estado de sesión sin exponer evidencias ni candidatas."""
    stmt = select(Case).where(Case.activo.is_(True)).order_by(Case.id.asc())
    if dificultad is not None:
        stmt = stmt.where(
            Case.dificultad_sugerida.in_(DIFFICULTY_FILTER_ALIASES[dificultad])
        )

    cases = list(db.scalars(stmt).all())
    if not cases:
        return CaseListResponse(items=[], total=0)

    case_ids = [case_obj.id for case_obj in cases]

    open_sessions = db.execute(
        select(Session.case_id, Session.id)
        .where(Session.case_id.in_(case_ids), Session.status == "open")
        .order_by(Session.started_at.desc(), Session.id.desc())
    ).all()

    active_by_case: dict[str, UUID] = {}
    for case_id, session_id in open_sessions:
        if case_id not in active_by_case:
            active_by_case[case_id] = session_id

    closed_sessions = db.execute(
        select(Session.case_id, Session.id)
        .where(Session.case_id.in_(case_ids), Session.status == "closed")
        .order_by(
            Session.finished_at.desc().nulls_last(),
            Session.started_at.desc(),
            Session.id.desc(),
        )
    ).all()

    last_closed_by_case: dict[str, UUID] = {}
    for case_id, session_id in closed_sessions:
        if case_id not in last_closed_by_case:
            last_closed_by_case[case_id] = session_id

    items: list[CaseListItem] = []
    for case_obj in cases:
        active_id = active_by_case.get(case_obj.id)
        closed_id = last_closed_by_case.get(case_obj.id)

        if active_id is not None:
            derived_status: CaseStatus = "en_progreso"
        elif closed_id is not None:
            derived_status = "resuelto"
        else:
            derived_status = "sin_iniciar"

        if estado is not None and derived_status != estado:
            continue

        items.append(
            CaseListItem(
                id=case_obj.id,
                titulo=case_obj.titulo,
                motivo_consulta=case_obj.motivo_consulta,
                dificultad_sugerida=case_obj.dificultad_sugerida,
                activo=case_obj.activo,
                estado=derived_status,
                active_session_id=active_id,
                last_closed_session_id=closed_id,
            )
        )

    return CaseListResponse(items=items, total=len(items))
