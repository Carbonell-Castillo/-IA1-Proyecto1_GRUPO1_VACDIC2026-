"""Router dedicado para exponer el grafo clínico derivado de SWI-Prolog por sesión."""

from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session as OrmSession

from app.db import get_db
from app.routers.sessions import (
    _extract_positive_patient_atoms,
    _extract_revealed_context,
    _load_session_with_case,
)
from app.schemas.graph import SessionGraphResponse
from app.services.session_graph import (
    build_graph_from_saved_report,
    build_prolog_session_graph,
)

router = APIRouter(prefix="/sessions", tags=["sessions-graph"])


@router.get("/{session_id}/graph", response_model=SessionGraphResponse)
def get_session_graph(
    session_id: UUID,
    db: OrmSession = Depends(get_db),
) -> SessionGraphResponse:
    """Devuelve el grafo inmutable de cierre si la sesión cerró o el grafo progresivo vivo."""
    db.expire_all()
    session_obj, case_obj = _load_session_with_case(db, session_id)

    if session_obj.status == "closed" and session_obj.report is not None:
        return build_graph_from_saved_report(session_obj, session_obj.report)

    ordered_actions = sorted(
        session_obj.actions,
        key=lambda act: (act.sequence_order, act.created_at),
    )
    (
        revealed_ev_ids,
        _revealed_ant_ids,
        _revealed_dec_ids,
        revealed_for_prolog_evs,
        revealed_for_prolog_ants,
        _revealed_for_prolog_decs,
    ) = _extract_revealed_context(case_obj, ordered_actions)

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

    return build_prolog_session_graph(
        db=db,
        session_obj=session_obj,
        case_obj=case_obj,
        revealed_ev_ids=revealed_ev_ids,
        revealed_for_prolog_evs=revealed_for_prolog_evs,
        revealed_for_prolog_ants=revealed_for_prolog_ants,
        alergias_pos=alergias_pos,
        cronicas_pos=cronicas_pos,
        meds_pos=meds_pos,
    )
