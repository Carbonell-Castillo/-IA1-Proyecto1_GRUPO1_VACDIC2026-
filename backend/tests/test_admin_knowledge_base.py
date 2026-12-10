"""Lectura administrativa de hechos realmente activos en SWI-Prolog."""

import json
from pathlib import Path
from secrets import token_urlsafe

from fastapi.testclient import TestClient

from app import main
from app.config import settings
from app.db import SessionLocal
from app.models import Evidence
from app.services.case_loader import load_case_file
from app.services.prolog_engine import prolog_engine

FEVER_JSON_PATH = Path(settings.seed_data_dir) / "caso_fiebre_01.json"
ADMIN_TEST_TOKEN = token_urlsafe(32)


def _fever_case(payload: dict) -> dict:
    return next(
        item for item in payload["casos"] if item["caso_id"] == "caso_fiebre_01"
    )


def test_admin_endpoint_requires_bearer_and_lists_loaded_facts(monkeypatch) -> None:
    """La API refleja las categorías db_* cargadas y omite valores sensibles."""
    monkeypatch.setattr(settings, "admin_api_token", ADMIN_TEST_TOKEN)
    with TestClient(main.app) as client:
        unauthorized = client.get("/admin/knowledge-base")
        response = client.get(
            "/admin/knowledge-base",
            headers={"Authorization": f"Bearer {ADMIN_TEST_TOKEN}"},
        )

    assert unauthorized.status_code == 401
    assert response.status_code == 200
    payload = response.json()
    case = _fever_case(payload)
    assert payload["motor"] == "swi_prolog"
    assert payload["estado"] == "ok"
    assert payload["control_acceso"] == "token_compartido"
    assert case["pacientes"]["estado"] == "integrada"
    assert case["pacientes"]["hechos"] == [{"id": "pac_caso_fiebre_01"}]
    assert {item["id"] for item in case["candidatas"]["hechos"]} == {
        "dengue",
        "influenza",
        "covid_19",
        "faringitis_bacteriana",
    }
    fever = next(
        item for item in case["evidencias"]["hechos"]
        if item["id"] == "ev_fiebre_alta"
    )
    assert fever == {
        "id": "ev_fiebre_alta",
        "categoria": "signo",
        "orden_temporal": 1,
    }
    assert case["antecedentes"]["hechos"]
    assert case["declaraciones"]["hechos"]
    assert "catalogo_farmacia" not in case
    assert payload["catalogo_farmacia"]["estado"] == "integrada"
    assert payload["catalogo_farmacia"]["hechos"]

    serialized = json.dumps(payload).lower()
    for omitted in (
        "resultado",
        "valor_declarado",
        "motivo_consulta",
        "edad_anios",
        "peso_kg",
        "alergias",
    ):
        assert omitted not in serialized


def test_admin_endpoint_fails_closed_when_token_is_not_configured(monkeypatch) -> None:
    monkeypatch.setattr(settings, "admin_api_token", "")
    with TestClient(main.app) as client:
        response = client.get("/admin/knowledge-base")

    assert response.status_code == 503


def test_authorized_admin_endpoint_returns_active_global_medicine_catalog(
    monkeypatch,
) -> None:
    """La respuesta administrativa incluye medicamentos activos del módulo Prolog."""
    monkeypatch.setattr(settings, "admin_api_token", ADMIN_TEST_TOKEN)
    with TestClient(main.app) as client:
        response = client.get(
            "/admin/knowledge-base",
            headers={"Authorization": f"Bearer {ADMIN_TEST_TOKEN}"},
        )

    assert response.status_code == 200
    catalog = response.json()["catalogo_farmacia"]
    assert catalog["estado"] == "integrada"
    medicines = catalog["hechos"]
    assert len(medicines) == 21
    assert len({medicine["id"] for medicine in medicines}) == 21
    assert all(medicine["activo"] is True for medicine in medicines)
    acetaminophen = next(
        item for item in medicines if item["id"] == "med_acetaminofen_500_tab"
    )
    assert acetaminophen == {
        "id": "med_acetaminofen_500_tab",
        "nombre": "Acetaminofen 500 mg (tableta recubierta)",
        "principio_activo": "acetaminofen",
        "clase_farmacologica": "analgesico_antipiretico",
        "presentacion": "Tableta recubierta 500 mg",
        "via": "oral",
        "activo": True,
    }


def test_saved_postgresql_change_appears_after_existing_prolog_sync(monkeypatch) -> None:
    """Una edición persistida y sincronizada cambia la consulta posterior a Prolog."""
    monkeypatch.setattr(settings, "admin_api_token", ADMIN_TEST_TOKEN)
    auth_headers = {"Authorization": f"Bearer {ADMIN_TEST_TOKEN}"}
    db = SessionLocal()
    try:
        load_case_file(db, FEVER_JSON_PATH, overwrite_existing=True)
        prolog_engine.sync_facts_from_db(db)

        with TestClient(main.app) as client:
            before_response = client.get(
                "/admin/knowledge-base", headers=auth_headers
            )
            assert before_response.status_code == 200
            before_case = _fever_case(before_response.json())
            before_fact = next(
                item for item in before_case["evidencias"]["hechos"]
                if item["id"] == "ev_fiebre_alta"
            )
            assert before_fact["orden_temporal"] == 1

            evidence = db.get(Evidence, ("caso_fiebre_01", "ev_fiebre_alta"))
            assert evidence is not None
            evidence.orden_temporal = 99
            db.commit()

            synced_count = prolog_engine.sync_facts_from_db(db)
            assert synced_count > 0

            after_response = client.get(
                "/admin/knowledge-base", headers=auth_headers
            )
            assert after_response.status_code == 200
            after_case = _fever_case(after_response.json())
            after_fact = next(
                item for item in after_case["evidencias"]["hechos"]
                if item["id"] == "ev_fiebre_alta"
            )
            assert after_fact["orden_temporal"] == 99
    finally:
        load_case_file(db, FEVER_JSON_PATH, overwrite_existing=True)
        prolog_engine.sync_facts_from_db(db)
        db.close()


def test_empty_active_prolog_base_has_explicit_api_state(monkeypatch) -> None:
    monkeypatch.setattr(prolog_engine, "list_loaded_knowledge_base", lambda: [])
    monkeypatch.setattr(prolog_engine, "list_active_catalog_medicines", lambda: [])
    monkeypatch.setattr(settings, "admin_api_token", ADMIN_TEST_TOKEN)
    with TestClient(main.app) as client:
        response = client.get(
            "/admin/knowledge-base",
            headers={"Authorization": f"Bearer {ADMIN_TEST_TOKEN}"},
        )

    assert response.status_code == 200
    assert response.json()["estado"] == "sin_hechos"
    assert response.json()["casos"] == []
    assert response.json()["catalogo_farmacia"] == {
        "estado": "integrada",
        "hechos": [],
    }
