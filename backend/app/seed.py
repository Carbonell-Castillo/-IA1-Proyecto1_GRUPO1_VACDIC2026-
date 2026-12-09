"""CLI idempotente para poblar PostgreSQL con los casos clínicos iniciales."""

from pathlib import Path

from app.db import SessionLocal
from app.services.case_loader import seed_default_cases


def run_seed(data_dir: str | Path | None = None) -> list[str]:
    """Ejecuta la carga inicial de casos sobre la base de datos configurada."""
    db = SessionLocal()
    try:
        return seed_default_cases(db, data_dir=data_dir)
    finally:
        db.close()


if __name__ == "__main__":
    case_ids = run_seed()
    print(f"Seed completado -> casos cargados: {case_ids}")
