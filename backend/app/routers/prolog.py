"""Endpoints de integración FastAPI -> PySwip -> SWI-Prolog."""

from fastapi import APIRouter, HTTPException, status

from app.schemas.prolog import (
    EvaluarCandidataRequest,
    EvaluarCandidataResponse,
    PrologPingResponse,
)
from app.services.prolog_engine import RevealedEvidence, prolog_engine

router = APIRouter(prefix="/api/prolog", tags=["prolog"])


@router.get("/ping", response_model=PrologPingResponse)
def ping_prolog() -> PrologPingResponse:
    """Consulta ping_motor/1 en SWI-Prolog mediante PySwip."""
    try:
        estado = prolog_engine.ping()
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Motor Prolog no disponible: {exc}",
        ) from exc
    return PrologPingResponse(status="ok", estado=estado)


@router.post("/evaluar", response_model=EvaluarCandidataResponse)
def evaluar_candidata(
    payload: EvaluarCandidataRequest,
) -> EvaluarCandidataResponse:
    """Evalúa una candidata clínica enviando solo evidencias reveladas de la sesión."""
    evidencias = [
        RevealedEvidence(id=item.id, valor=item.valor)
        for item in payload.evidencias_reveladas
    ]
    try:
        result = prolog_engine.evaluar_candidata(
            caso_id=payload.caso_id,
            sesion_id=payload.sesion_id,
            candidata_id=payload.candidata_id,
            evidencias_reveladas=evidencias,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Error al consultar SWI-Prolog: {exc}",
        ) from exc

    return EvaluarCandidataResponse(
        caso_id=payload.caso_id,
        sesion_id=payload.sesion_id,
        candidata_id=payload.candidata_id,
        estado=result["estado"],
        regla_id=result["regla_id"],
        motivo=result["motivo"],
    )
