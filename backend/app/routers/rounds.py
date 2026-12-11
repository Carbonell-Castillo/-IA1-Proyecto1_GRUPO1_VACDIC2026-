"""Modo multicaso: rondas que agrupan sesiones y su resumen (O11, #49)."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status as http_status
from sqlalchemy import select
from sqlalchemy.orm import Session as OrmSession, selectinload

from app.db import get_db
from app.models import Case, MulticaseRound, Session as SessionModel
from app.schemas.rounds import RoundListResponse, RoundResponse, RoundSessionItem
from app.services.rounds import SesionDeRonda, resumir_ronda

router = APIRouter(prefix="/rounds", tags=["multicaso"])


def _cargar_ronda(db: OrmSession, round_id: UUID) -> MulticaseRound:
    ronda = db.scalar(
        select(MulticaseRound)
        .options(selectinload(MulticaseRound.sessions).selectinload(SessionModel.report))
        .where(MulticaseRound.id == round_id)
    )
    if ronda is None:
        raise HTTPException(status_code=http_status.HTTP_404_NOT_FOUND, detail="Ronda multicaso no encontrada.")
    return ronda


def _respuesta(db: OrmSession, ronda: MulticaseRound) -> RoundResponse:
    sesiones = sorted(ronda.sessions, key=lambda s: (s.started_at, str(s.id)))
    titulos = dict(
        db.execute(select(Case.id, Case.titulo).where(Case.id.in_({s.case_id for s in sesiones}))).all()
    ) if sesiones else {}
    items: list[RoundSessionItem] = []
    resumen: list[SesionDeRonda] = []
    for s in sesiones:
        cerrada = s.status == "closed" and s.report is not None
        outcome = s.report.outcome if cerrada and s.report else None
        score = float(s.score) if s.score is not None else None
        items.append(
            RoundSessionItem(
                id=s.id,
                case_id=s.case_id,
                case_title=titulos.get(s.case_id, s.case_id),
                status="closed" if s.status == "closed" else "open",
                difficulty=s.difficulty,
                started_at=s.started_at,
                finished_at=s.finished_at,
                duration_seconds=s.duration_seconds if cerrada else None,
                score=score if cerrada else None,
                outcome=outcome,
            )
        )
        resumen.append(
            SesionDeRonda(
                status="closed" if cerrada else "open",
                outcome=outcome,
                duration_seconds=s.duration_seconds,
                score=score,
            )
        )
    return RoundResponse(
        id=ronda.id,
        status=ronda.status,
        created_at=ronda.created_at,
        sesiones=items,
        estadisticas=resumir_ronda(resumen),
    )


@router.post("", response_model=RoundResponse, status_code=http_status.HTTP_201_CREATED)
def create_round(db: OrmSession = Depends(get_db)) -> RoundResponse:
    """Abre una ronda; las sesiones se agregan con `POST /sessions` y `round_id`."""
    ronda = MulticaseRound(status="open")
    db.add(ronda)
    db.commit()
    return _respuesta(db, _cargar_ronda(db, ronda.id))


@router.get("", response_model=RoundListResponse)
def list_rounds(db: OrmSession = Depends(get_db)) -> RoundListResponse:
    rondas = db.scalars(
        select(MulticaseRound)
        .options(selectinload(MulticaseRound.sessions).selectinload(SessionModel.report))
        .order_by(MulticaseRound.created_at.desc(), MulticaseRound.id.desc())
    ).all()
    items = [_respuesta(db, r) for r in rondas]
    return RoundListResponse(items=items, total=len(items))


@router.get("/{round_id}", response_model=RoundResponse)
def get_round(round_id: UUID, db: OrmSession = Depends(get_db)) -> RoundResponse:
    return _respuesta(db, _cargar_ronda(db, round_id))


@router.post("/{round_id}/finish", response_model=RoundResponse)
def finish_round(round_id: UUID, db: OrmSession = Depends(get_db)) -> RoundResponse:
    """Cierra la ronda: ya no admite sesiones nuevas. Repetirlo no cambia nada."""
    ronda = db.scalar(select(MulticaseRound).where(MulticaseRound.id == round_id).with_for_update())
    if ronda is None:
        raise HTTPException(status_code=http_status.HTTP_404_NOT_FOUND, detail="Ronda multicaso no encontrada.")
    if ronda.status != "closed":
        ronda.status = "closed"
    db.commit()
    return _respuesta(db, _cargar_ronda(db, round_id))
