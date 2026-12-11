"""I01: FastAPI → PySwip → Prolog con PostgreSQL migrado en los tres casos (#31)."""

import json
from pathlib import Path
from uuid import UUID

from fastapi.testclient import TestClient
import pytest

from app.config import settings
from app.db import SessionLocal
from app.main import app
from app.models import Session as SessionModel
from app.services.prolog_engine import prolog_engine

CASOS = ["caso_fiebre_01", "caso_digestivo_01", "caso_respiratorio_01"]
SOLUCION_FICHA = {
    "caso_fiebre_01": "dengue",
    "caso_digestivo_01": "intoxicacion_alimentaria",
    "caso_respiratorio_01": "sinusitis",
}


def _caso_json(case_id: str) -> dict:
    return json.loads((Path(settings.seed_data_dir) / f"{case_id}.json").read_text(encoding="utf-8"))


def _revelar(client: TestClient, session_id: str, action_type: str, target_id: str) -> None:
    resp = client.post(
        f"/sessions/{session_id}/actions",
        json={"action_type": action_type, "target_id": target_id},
    )
    assert resp.status_code == 200, resp.text


def _resumen(diag: dict) -> tuple:
    """Campos comparables entre la API y la consulta directa a Prolog."""
    ranking = {
        item.get("id", item.get("candidata_id")): (item["estado"], item["nivel_probabilidad"])
        for item in diag["ranking_candidatas"]
    }
    return (
        diag["diagnostico_probable"],
        diag["estado_diagnostico"],
        diag["nivel_probabilidad"],
        sorted(diag["reglas_activadas"]),
        ranking,
    )


@pytest.fixture
def sesiones_creadas():
    ids: list[str] = []
    yield ids
    with SessionLocal() as db:
        for session_id in ids:
            row = db.get(SessionModel, UUID(session_id))
            if row is not None:
                db.delete(row)
        db.commit()


def test_i01_salud_y_los_tres_casos_cargados() -> None:
    with TestClient(app) as client:
        salud = client.get("/health").json()
        assert salud["status"] == "ok"
        assert salud["prolog"] == "ok_logic_detective"
        assert salud["alembic_revision"]

        listados = {c["id"] for c in client.get("/cases").json()["items"]}
        assert set(CASOS) <= listados

    cargados = {c["caso_id"] for c in prolog_engine.list_loaded_cases()}
    assert set(CASOS) <= cargados


@pytest.mark.parametrize("case_id", CASOS)
def test_i01_la_api_usa_solo_lo_revelado_y_coincide_con_prolog(case_id: str, sesiones_creadas) -> None:
    data = _caso_json(case_id)
    evidencias = [(ev["id"], ev["resultado"]) for ev in data["evidences"]]
    antecedentes = [(rf["id"], rf["valor"]) for rf in data["risk_factors"]]

    with TestClient(app) as client:
        completa = client.post("/sessions", json={"case_id": case_id, "difficulty": "normal"}).json()["id"]
        parcial = client.post("/sessions", json={"case_id": case_id, "difficulty": "normal"}).json()["id"]
        sesiones_creadas.extend([completa, parcial])

        for ev_id, _ in evidencias:
            _revelar(client, completa, "revelar_evidencia", ev_id)
        for ant_id, _ in antecedentes:
            _revelar(client, completa, "revelar_antecedente", ant_id)
        _revelar(client, parcial, "revelar_evidencia", evidencias[0][0])

        api_completa = client.get(f"/sessions/{completa}").json()["diagnostico_prolog"]
        api_parcial = client.get(f"/sessions/{parcial}").json()["diagnostico_prolog"]

    directo_completa = prolog_engine.evaluar_diagnostico(case_id, "i01_completa", evidencias, antecedentes)
    directo_parcial = prolog_engine.evaluar_diagnostico(case_id, "i01_parcial", evidencias[:1], [])

    assert _resumen(api_completa) == _resumen(directo_completa)
    assert _resumen(api_parcial) == _resumen(directo_parcial)
    assert _resumen(api_parcial) != _resumen(api_completa)
    # Mismos átomos que U04: diagnóstico de la ficha, confirmado y primero en el ranking.
    assert api_completa["diagnostico_probable"] == SOLUCION_FICHA[case_id]
    assert api_completa["estado_diagnostico"] == "confirmado_probable"
    assert api_completa["nivel_probabilidad"] in {"alto", "medio"}
    assert api_completa["ranking_candidatas"][0]["id"] == SOLUCION_FICHA[case_id]
