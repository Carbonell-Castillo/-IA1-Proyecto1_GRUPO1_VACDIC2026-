"""CLI idempotente para poblar PostgreSQL con los casos clínicos iniciales."""

import argparse
from pathlib import Path

from app.db import SessionLocal
from app.services.case_loader import seed_default_cases


def run_seed(
    data_dir: str | Path | None = None,
    *,
    overwrite_existing: bool = False,
) -> list[str]:
    """Ejecuta la carga inicial de casos sobre la base de datos configurada."""
    db = SessionLocal()
    try:
        return seed_default_cases(
            db, data_dir=data_dir, overwrite_existing=overwrite_existing
        )
    finally:
        db.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="Siembra los casos iniciales en PostgreSQL."
    )
    parser.add_argument(
        "--overwrite",
        action="store_true",
        help="Sobrescribe casos ya existentes con los archivos JSON semilla.",
    )
    args = parser.parse_args()
    case_ids = run_seed(overwrite_existing=args.overwrite)
    print(f"Seed completado -> casos cargados: {case_ids}")
