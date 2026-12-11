"""Endpoints del módulo administrativo protegidos por token Bearer."""

from hmac import compare_digest
from typing import Any

from fastapi import APIRouter, Body, Depends, HTTPException, status
from fastapi.responses import JSONResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session as OrmSession

from app.config import settings
from app.db import get_db
from app.schemas.admin_cases import (
    AdminCaseDetailResponse,
    AdminCaseListResponse,
)
from app.schemas.admin_medications import (
    AdminMedicationDetailResponse,
    AdminMedicationListResponse,
)
from app.schemas.case_import import CaseImportRequest
from app.schemas.prolog import BaseConocimientoResponse
from app.services.case_admin import (
    CaseAdminError,
    create_admin_case,
    get_admin_case_detail,
    list_admin_cases,
    update_admin_case,
)
from app.services.case_import import import_case
from app.services.medication_admin import (
    create_admin_medication,
    get_admin_medication_detail,
    list_admin_medications,
    update_admin_medication,
)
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


def _error_response(exc: CaseAdminError) -> JSONResponse:
    content: dict[str, Any] = {"detail": exc.detail}
    if exc.code is not None:
        content["code"] = exc.code
    if exc.retryable:
        content["retryable"] = True
    if exc.errors:
        content["errors"] = exc.errors
    return JSONResponse(status_code=exc.status_code, content=content)


@router.get("/cases", response_model=AdminCaseListResponse)
def read_admin_cases(
    _authorized: None = Depends(require_admin_access),
    db: OrmSession = Depends(get_db),
) -> AdminCaseListResponse:
    """Lista los casos persistidos en PostgreSQL para administración."""
    return list_admin_cases(db)


@router.get("/cases/{case_id}", response_model=AdminCaseDetailResponse)
def read_admin_case_detail(
    case_id: str,
    _authorized: None = Depends(require_admin_access),
    db: OrmSession = Depends(get_db),
) -> AdminCaseDetailResponse | JSONResponse:
    """Devuelve el expediente completo editable de un caso clínico."""
    try:
        return get_admin_case_detail(db, case_id)
    except CaseAdminError as exc:
        return _error_response(exc)


@router.post(
    "/cases",
    response_model=AdminCaseDetailResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_admin_case_endpoint(
    payload: Any = Body(...),
    _authorized: None = Depends(require_admin_access),
    db: OrmSession = Depends(get_db),
) -> AdminCaseDetailResponse | JSONResponse:
    """Crea un caso completo y su paciente en una única transacción atómica."""
    try:
        return create_admin_case(db, payload)
    except CaseAdminError as exc:
        return _error_response(exc)


@router.post(
    "/cases/import",
    response_model=AdminCaseDetailResponse,
    status_code=status.HTTP_201_CREATED,
)
def import_admin_case_endpoint(
    payload: CaseImportRequest,
    _authorized: None = Depends(require_admin_access),
    db: OrmSession = Depends(get_db),
) -> AdminCaseDetailResponse | JSONResponse:
    """Importa un caso completo desde JSON o CSV en una única transacción (#48)."""
    try:
        return import_case(db, payload)
    except CaseAdminError as exc:
        return _error_response(exc)


@router.put("/cases/{case_id}", response_model=AdminCaseDetailResponse)
def update_admin_case_endpoint(
    case_id: str,
    payload: Any = Body(...),
    _authorized: None = Depends(require_admin_access),
    db: OrmSession = Depends(get_db),
) -> AdminCaseDetailResponse | JSONResponse:
    """Actualiza un caso y su paciente conservando IDs existentes en transacción única."""
    try:
        return update_admin_case(db, case_id, payload)
    except CaseAdminError as exc:
        return _error_response(exc)


@router.get("/medications", response_model=AdminMedicationListResponse)
def read_admin_medications(
    _authorized: None = Depends(require_admin_access),
    db: OrmSession = Depends(get_db),
) -> AdminMedicationListResponse:
    """Lista los medicamentos del catálogo persistidos en PostgreSQL."""
    return list_admin_medications(db)


@router.get("/medications/{medication_id}", response_model=AdminMedicationDetailResponse)
def read_admin_medication_detail(
    medication_id: str,
    _authorized: None = Depends(require_admin_access),
    db: OrmSession = Depends(get_db),
) -> AdminMedicationDetailResponse | JSONResponse:
    """Devuelve el detalle editable completo de un medicamento y sus hechos Prolog."""
    try:
        return get_admin_medication_detail(db, medication_id)
    except CaseAdminError as exc:
        return _error_response(exc)


@router.post(
    "/medications",
    response_model=AdminMedicationDetailResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_admin_medication_endpoint(
    payload: Any = Body(...),
    _authorized: None = Depends(require_admin_access),
    db: OrmSession = Depends(get_db),
) -> AdminMedicationDetailResponse | JSONResponse:
    """Crea un medicamento en PostgreSQL y recarga SWI-Prolog tras confirmar."""
    try:
        return create_admin_medication(db, payload)
    except CaseAdminError as exc:
        return _error_response(exc)


@router.put("/medications/{medication_id}", response_model=AdminMedicationDetailResponse)
def update_admin_medication_endpoint(
    medication_id: str,
    payload: Any = Body(...),
    _authorized: None = Depends(require_admin_access),
    db: OrmSession = Depends(get_db),
) -> AdminMedicationDetailResponse | JSONResponse:
    """Actualiza un medicamento conservando su ID y recargando SWI-Prolog post-commit."""
    try:
        return update_admin_medication(db, medication_id, payload)
    except CaseAdminError as exc:
        return _error_response(exc)
