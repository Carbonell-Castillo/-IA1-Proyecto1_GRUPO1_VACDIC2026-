"""Punto de entrada FastAPI para Logic Detective."""

from fastapi import Depends, FastAPI, HTTPException, status
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.db import get_db

app = FastAPI(
    title="Logic Detective API",
    description="API de soporte clínico y farmacéutico respaldada por SWI-Prolog y PostgreSQL.",
    version="0.1.0",
)


@app.get("/health")
def health_check(db: Session = Depends(get_db)) -> dict[str, str]:
    """Verifica disponibilidad de la API y conectividad básica con PostgreSQL."""
    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database unavailable",
        ) from exc
    return {"status": "ok", "database": "ok"}
