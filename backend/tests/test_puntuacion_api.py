"""Puntaje de O02 (#40) en la API de sesiones: recorridos, reintento y cierre."""

from uuid import UUID

from fastapi.testclient import TestClient

from app.db import SessionLocal
from app.main import app
from app.models import Session as SessionModel


def _revelar(client: TestClient, session_id: str, action_type: str, target_id: str) -> dict:
    response = client.post(
        f"/sessions/{session_id}/actions",
        json={"action_type": action_type, "target_id": target_id},
    )
    assert response.status_code == 200
    return response.json()


def test_dos_recorridos_reintento_y_cierre() -> None:
    created_ids: list[str] = []
    try:
        with TestClient(app) as client:
            ids = []
            for _ in range(2):
                created = client.post(
                    "/sessions", json={"case_id": "caso_digestivo_01", "difficulty": "normal"}
                )
                assert created.status_code == 201
                ids.append(created.json()["id"])
            created_ids.extend(ids)
            sesion_a, sesion_b = ids

            inicial = client.get(f"/sessions/{sesion_a}").json()["puntuacion"]
            assert inicial["puntaje"] == 100

            # A: 3 preguntas y 1 prueba -> 100 - 3*2 - 5 = 89.
            _revelar(client, sesion_a, "revelar_evidencia", "ev_vomitos_repetidos")
            _revelar(client, sesion_a, "revelar_antecedente", "ant_ingesta_alimento_riesgo")
            _revelar(client, sesion_a, "revelar_declaracion", "dec_niega_vomitos")
            paso = _revelar(client, sesion_a, "revelar_evidencia", "ev_panel_viral_gastrointestinal")
            assert paso["session"]["puntuacion"] == {
                "puntaje": 89.0,
                "puntaje_investigacion": 89,
                "preguntas": 3,
                "pruebas": 1,
                "pistas": 0,
                "factor_resultado": None,
            }

            reintento = _revelar(client, sesion_a, "revelar_evidencia", "ev_vomitos_repetidos")
            assert reintento["already_revealed"] is True
            assert reintento["session"]["puntuacion"]["puntaje"] == 89.0

            # B: 1 pregunta y 2 pruebas -> 100 - 2 - 2*5 = 88.
            _revelar(client, sesion_b, "revelar_evidencia", "ev_vomitos_repetidos")
            _revelar(client, sesion_b, "revelar_evidencia", "ev_panel_viral_gastrointestinal")
            otra = _revelar(client, sesion_b, "revelar_evidencia", "ev_antigeno_entamoeba_heces")
            assert otra["session"]["puntuacion"]["puntaje"] == 88.0

            # Cierre: diagnóstico de referencia sin respaldo del motor -> parcial (x0.5).
            cierre = client.post(
                f"/sessions/{sesion_a}/finish",
                json={"user_diagnosis": "intoxicacion_alimentaria"},
            )
            assert cierre.status_code == 200
            informe = cierre.json()["report"]
            assert informe["outcome"] == "parcial"
            assert informe["puntuacion"]["puntaje"] == 44.5
            assert informe["puntuacion"]["factor_resultado"] == 0.5

            guardado = client.get(f"/sessions/{sesion_a}/report").json()
            assert guardado["puntuacion"] == informe["puntuacion"]
            assert client.get(f"/sessions/{sesion_a}").json()["puntuacion"]["puntaje"] == 44.5

            historial = client.get("/sessions", params={"case_id": "caso_digestivo_01"}).json()
            scores = {item["id"]: item["score"] for item in historial["items"]}
            assert scores[sesion_a] == 44.5
            assert scores[sesion_b] is None

        with SessionLocal() as db:
            assert float(db.get(SessionModel, UUID(sesion_a)).score) == 44.5
    finally:
        with SessionLocal() as db:
            for session_id in created_ids:
                row = db.get(SessionModel, UUID(session_id))
                if row is not None:
                    db.delete(row)
            db.commit()
