"""Consultas de solo lectura del módulo administrativo."""

from hmac import compare_digest

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config import settings
from app.schemas.prolog import BaseConocimientoResponse
from app.services.prolog_engine import prolog_engine

router = APIRouter(prefix="/admin", tags=["administracion"])
bearer_scheme = HTTPBearer(auto_error=False)


def require_admin_access(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> None:
    """Exige el secreto administrativo configurado en runtime; falla cerrado."""
    expected = settings.admin_api_token
    if len(expected.encode("utf-8")) < 32:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="El acceso administrativo no está configurado en el servidor.",
        )

    supplied = credentials.credentials if credentials else ""
    if not credentials or credentials.scheme.lower() != "bearer" or not compare_digest(
        supplied.encode("utf-8"), expected.encode("utf-8")
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Se requiere autorización administrativa.",
            headers={"WWW-Authenticate": "Bearer"},
        )


@router.get(
    "/knowledge-base",
    response_model=BaseConocimientoResponse,
    response_model_exclude_none=True,
)
def read_knowledge_base(
    _authorized: None = Depends(require_admin_access),
) -> BaseConocimientoResponse:
    """Devuelve los hechos activos en Prolog solo con autorización administrativa."""
    try:
        cases = prolog_engine.list_loaded_knowledge_base()
        medicines = prolog_engine.list_active_catalog_medicines()
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="No fue posible consultar los hechos activos en SWI-Prolog.",
        ) from exc

    return BaseConocimientoResponse(
        estado="ok" if cases or medicines else "sin_hechos",
        casos=cases,
        catalogo_farmacia={"estado": "integrada", "hechos": medicines},
    )
