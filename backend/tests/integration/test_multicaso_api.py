"""Ronda multicaso por la API: varias sesiones, cierre y resumen persistido (O11, #49)."""

import json
from pathlib import Path
from uuid import UUID

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import select

from app.config import settings
from app.db import SessionLocal
from app.main import app
from app.models import MulticaseRound, Session as SessionModel


@pytest.fixture
def rondas():
    creadas: list[str] = []
    yield creadas
    with SessionLocal() as db:
        ids = [UUID(r) for r in creadas]
        for row in db.scalars(select(SessionModel).where(SessionModel.round_id.in_(ids))).all():
            db.delete(row)
        db.commit()
        for rid in ids:
            row = db.get(MulticaseRound, rid)
            if row is not None:
                db.delete(row)
        db.commit()


def _resolver_completo(client: TestClient, session_id: str, case_id: str) -> None:
    data = json.loads((Path(settings.seed_data_dir) / f"{case_id}.json").read_text(encoding="utf-8"))
    for ev in data["evidences"]:
        client.post(f"/sessions/{session_id}/actions", json={"action_type": "revelar_evidencia", "target_id": ev["id"]})
    for rf in data["risk_factors"]:
        client.post(f"/sessions/{session_id}/actions", json={"action_type": "revelar_antecedente", "target_id": rf["id"]})


def test_ronda_con_dos_cerradas_y_una_abierta(rondas) -> None:
    with TestClient(app) as client:
        ronda = client.post("/rounds")
        assert ronda.status_code == 201
        rid = ronda.json()["id"]
        rondas.append(rid)

        sesiones = {}
        for case_id in ("caso_fiebre_01", "caso_digestivo_01", "caso_respiratorio_01"):
            resp = client.post("/sessions", json={"case_id": case_id, "difficulty": "normal", "round_id": rid})
            assert resp.status_code == 201
            assert resp.json()["round_id"] == rid
            sesiones[case_id] = resp.json()["id"]

        _resolver_completo(client, sesiones["caso_fiebre_01"], "caso_fiebre_01")
        fiebre = client.post(f"/sessions/{sesiones['caso_fiebre_01']}/finish", json={"user_diagnosis": "dengue"}).json()["report"]
        digestivo = client.post(
            f"/sessions/{sesiones['caso_digestivo_01']}/finish", json={"user_diagnosis": "gastritis"}
        ).json()["report"]
        assert fiebre["outcome"] == "acierto"

        resumen = client.get(f"/rounds/{rid}").json()
        stats = resumen["estadisticas"]
        assert (stats["sesiones_total"], stats["sesiones_cerradas"], stats["sesiones_abiertas"]) == (3, 2, 1)
        assert stats["casos_resueltos"] == 2
        assert stats["aciertos"] == 1
        assert stats["precision_pct"] == 50.0
        assert stats["duracion_total_segundos"] == fiebre["duration_seconds"] + digestivo["duration_seconds"]
        assert stats["puntaje_total"] == round(fiebre["puntuacion"]["puntaje"] + digestivo["puntuacion"]["puntaje"], 2)
        abierta = next(s for s in resumen["sesiones"] if s["case_id"] == "caso_respiratorio_01")
        assert abierta["status"] == "open" and abierta["score"] is None and abierta["outcome"] is None

        # Recuperar la ronda guardada da el mismo resultado.
        assert client.get(f"/rounds/{rid}").json() == resumen
        assert rid in {r["id"] for r in client.get("/rounds").json()["items"]}

        historial = {i["id"]: i for i in client.get("/sessions").json()["items"]}
        assert historial[sesiones["caso_fiebre_01"]]["round_id"] == rid


def test_ronda_cerrada_no_admite_sesiones_y_cierre_idempotente(rondas) -> None:
    with TestClient(app) as client:
        rid = client.post("/rounds").json()["id"]
        rondas.append(rid)
        assert client.post(f"/rounds/{rid}/finish").json()["status"] == "closed"
        assert client.post(f"/rounds/{rid}/finish").json()["status"] == "closed"
        cerrada = client.post("/sessions", json={"case_id": "caso_fiebre_01", "round_id": rid})
        assert cerrada.status_code == 409
        inexistente = client.post(
            "/sessions", json={"case_id": "caso_fiebre_01", "round_id": "00000000-0000-0000-0000-000000000000"}
        )
        assert inexistente.status_code == 404
        assert client.get("/rounds/00000000-0000-0000-0000-000000000000").status_code == 404
