"""Punto de entrada FastAPI para Logic Detective."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.config import settings
from app.db import SessionLocal, get_db
from app.routers.admin import router as admin_router
from app.routers.cases import router as cases_router
from app.routers.graph import router as graph_router
from app.routers.sessions import router as sessions_router
from app.routers.prolog import router as prolog_router
from app.routers.reports_pdf import router as reports_pdf_router
from app.routers.rounds import router as rounds_router
from app.services.case_loader import seed_default_cases
from app.services.medication_loader import seed_default_medications
from app.services.prolog_engine import prolog_engine


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    """Ejecuta el seed inicial de casos y catálogo farmacéutico tras migrar."""
    if settings.auto_seed_on_startup:
        db = SessionLocal()
        try:
            tables = set(inspect(db.bind).get_table_names())
            if "cases" in tables:
                seed_default_cases(db)
            if "medications" in tables:
                seed_default_medications(db)
            if "cases" in tables or "medications" in tables:
                prolog_engine.sync_facts_from_db(db)
        finally:
            db.close()
    yield


app = FastAPI(
    title="Logic Detective API",
    description="API de soporte clínico y farmacéutico respaldada por SWI-Prolog y PostgreSQL.",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "PATCH", "OPTIONS"],
    allow_headers=["*"],
)

app.include_router(cases_router)
app.include_router(graph_router)
app.include_router(sessions_router)
app.include_router(prolog_router)
app.include_router(reports_pdf_router)
app.include_router(rounds_router)
app.include_router(admin_router)


@app.get("/health")
def health_check(db: Session = Depends(get_db)) -> dict[str, str | None]:
    """Verifica PostgreSQL, revisión de Alembic y ping del motor SWI-Prolog."""
    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database unavailable",
        ) from exc

    alembic_revision: str | None = None
    try:
        alembic_revision = db.execute(
            text("SELECT version_num FROM alembic_version LIMIT 1")
        ).scalar_one_or_none()
    except SQLAlchemyError:
        alembic_revision = None

    try:
        prolog_status = prolog_engine.ping()
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Prolog engine unavailable",
        ) from exc

    return {
        "status": "ok",
        "database": "ok",
        "prolog": prolog_status,
        "alembic_revision": alembic_revision,
    }
