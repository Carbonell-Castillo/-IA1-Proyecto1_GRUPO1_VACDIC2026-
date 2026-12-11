"""Servicio de lectura segura de metadatos del catálogo farmacéutico."""

from functools import lru_cache
import json
from pathlib import Path
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session as OrmSession

from app.config import settings
from app.models import Medication

DEFAULT_CATALOG_PATH = (
    Path(settings.seed_data_dir).parent
    / "medicamentos"
    / "catalogo_medicamentos.json"
)
REPO_FALLBACK_CATALOG_PATH = (
    Path(__file__).resolve().parents[2]
    / "data"
    / "medicamentos"
    / "catalogo_medicamentos.json"
)


@lru_cache(maxsize=1)
def _load_seed_catalog_by_id() -> dict[str, dict[str, Any]]:
    """Carga en memoria el catálogo base JSON cuando existe en el repositorio."""
    catalog_path = (
        DEFAULT_CATALOG_PATH
        if DEFAULT_CATALOG_PATH.is_file()
        else REPO_FALLBACK_CATALOG_PATH
    )
    if not catalog_path.is_file():
        return {}
    raw_text = catalog_path.read_text(encoding="utf-8")
    payload = json.loads(raw_text)
    raw_items = (
        payload.get("medications") or payload.get("medicamentos")
        if isinstance(payload, dict)
        else []
    )
    if not isinstance(raw_items, list):
        return {}

    catalog: dict[str, dict[str, Any]] = {}
    for item in raw_items:
        if not isinstance(item, dict):
            continue
        med_id = str(item.get("id") or "").strip()
        if not med_id:
            continue
        catalog[med_id] = {
            "id": med_id,
            "nombre": str(item.get("nombre_comercial_o_generico") or med_id),
            "principio_activo": str(item.get("principio_activo") or ""),
            "clase_farmacologica": item.get("clase_farmacologica"),
            "presentacion": item.get("presentacion"),
            "via": item.get("via"),
            "dosis_referencia": item.get("dosis_referencia"),
            "fuente_dailymed": item.get("fuente_dailymed"),
        }
    return catalog


def load_medication_metadata_map(db: OrmSession) -> dict[str, dict[str, Any]]:
    """Combina el catálogo JSON base con filas persistidas en PostgreSQL si existen."""
    catalog: dict[str, dict[str, Any]] = {
        med_id: dict(entry) for med_id, entry in _load_seed_catalog_by_id().items()
    }
    db_rows = list(db.scalars(select(Medication)).all())
    for row in db_rows:
        existing = catalog.get(row.id, {})
        dosis_dict = row.dosis_referencia if isinstance(row.dosis_referencia, dict) else {}
        catalog[row.id] = {
            "id": row.id,
            "nombre": row.nombre_comercial_o_generico,
            "principio_activo": row.principio_activo,
            "clase_farmacologica": (
                dosis_dict.get("clase_farmacologica")
                or existing.get("clase_farmacologica")
            ),
            "presentacion": row.presentacion,
            "via": row.via,
            "dosis_referencia": row.dosis_referencia,
            "fuente_dailymed": row.fuente_dailymed,
        }
    return catalog
