"""Pruebas de API e integración PySwip para sesiones y revelado progresivo (#13)."""

from datetime import datetime, timezone
from uuid import UUID

from fastapi.testclient import TestClient

from app.db import SessionLocal
from app.main import app
from app.models import Session


def _cleanup_sessions(session_ids: list[str]) -> None:
    if not session_ids:
        return
    with SessionLocal() as db:
        for sid in session_ids:
            row = db.get(Session, UUID(sid))
            if row is not None:
                db.delete(row)
        db.commit()


def test_open_session_initial_state_without_hidden_leaks() -> None:
    """POST /sessions crea sesión abierta y oculta resultados, alarmas y declaraciones no reveladas."""
    created_ids: list[str] = []
    try:
        with TestClient(app) as client:
            resp = client.post(
                "/sessions",
                json={"case_id": "caso_fiebre_01", "difficulty": "facil"},
            )
            assert resp.status_code == 201
            data = resp.json()
            created_ids.append(data["id"])

            assert data["case_id"] == "caso_fiebre_01"
            assert data["status"] == "open"
            assert data["difficulty"] == "facil"
            assert data["hints_limit"] == 5
            assert data["hints_used"] == 0
            assert data["bitacora"] == []

            for cat in ("sintoma", "signo", "prueba", "antecedente"):
                for item in data["acciones_disponibles"][cat]:
                    assert item["revelado"] is False
                    assert set(item.keys()) == {
                        "id",
                        "categoria",
                        "action_type",
                        "etiqueta_accion",
                        "revelado",
                    }
                    assert "es_alarma" not in item
                    assert "resultado" not in item
                    assert "valor_medido" not in item
                    assert "valor" not in item

            for st_item in data["acciones_disponibles"]["declaracion"]:
                assert st_item["revelado"] is False
                assert set(st_item.keys()) == {
                    "id",
                    "categoria",
                    "action_type",
                    "etiqueta_accion",
                    "fuente",
                    "revelado",
                }
                assert "texto" not in st_item
                assert "valor_declarado" not in st_item
                assert "momento_temporal" not in st_item

            for cand in data["evaluacion_prolog"]:
                assert cand["estado"] == "evidencia_insuficiente"
                assert cand["reglas_activadas"] == []

            raw_text = resp.text.lower()
            for secret_snippet in (
                "39.2",
                "92000",
                "leucopenia",
                "signo de alarma",
                "el paciente niega haber salido",
                "un acompañante familiar relata",
            ):
                assert secret_snippet not in raw_text

            get_resp = client.get(f"/sessions/{data['id']}")
            assert get_resp.status_code == 200
            assert get_resp.json()["id"] == data["id"]
    finally:
        _cleanup_sessions(created_ids)


def test_progressive_reveal_updates_prolog_compatible_and_descartada() -> None:
    """Al revelar hallazgos en caso_fiebre_01, SWI-Prolog transiciona a compatible y descartada."""
    created_ids: list[str] = []
    try:
        with TestClient(app) as client:
            resp = client.post(
                "/sessions",
                json={"case_id": "caso_fiebre_01", "difficulty": "normal"},
            )
            assert resp.status_code == 201
            session_id = resp.json()["id"]
            created_ids.append(session_id)

            reveal_steps = [
                ("revelar_evidencia", "ev_fiebre_alta"),
                ("revelar_evidencia", "ev_dolor_retroocular"),
                ("revelar_evidencia", "ev_mialgias_artralgias"),
                ("revelar_antecedente", "ant_viaje_zona_endemica"),
                ("revelar_evidencia", "ev_prueba_rapida_influenza"),
                ("revelar_evidencia", "ev_dolor_abdominal_intenso"),
            ]
            last_payload = None
            for idx, (action_type, target_id) in enumerate(reveal_steps, start=1):
                act_resp = client.post(
                    f"/sessions/{session_id}/actions",
                    json={"action_type": action_type, "target_id": target_id},
                )
                assert act_resp.status_code == 200
                body = act_resp.json()
                assert body["already_revealed"] is False
                assert body["action"]["sequence_order"] == idx
                assert body["action"]["target_id"] == target_id
                last_payload = body["session"]

            assert last_payload is not None
            eval_map = {c["id"]: c for c in last_payload["evaluacion_prolog"]}

            assert eval_map["dengue"]["estado"] == "compatible"
            assert "r_comp_dengue_clinica" in eval_map["dengue"]["reglas_activadas"]
            assert eval_map["dengue"]["criterios_faltantes"] == []

            assert eval_map["influenza"]["estado"] == "descartada"
            assert (
                "r_excl_influenza_prueba_neg"
                in eval_map["influenza"]["reglas_activadas"]
            )

            signos = {
                item["id"]: item
                for item in last_payload["acciones_disponibles"]["signo"]
            }
            assert signos["ev_fiebre_alta"]["revelado"] is True
            assert signos["ev_fiebre_alta"]["valor_medido"] == "39.2"
            assert signos["ev_dolor_abdominal_intenso"]["revelado"] is True
            assert signos["ev_dolor_abdominal_intenso"]["es_alarma"] is True

            pruebas = {
                item["id"]: item
                for item in last_payload["acciones_disponibles"]["prueba"]
            }
            assert pruebas["ev_ns1_dengue"]["revelado"] is False
            assert len(last_payload["bitacora"]) == len(reveal_steps)
    finally:
        _cleanup_sessions(created_ids)


def test_two_sessions_maintain_strict_isolation() -> None:
    """Dos sesiones simultáneas en caso_fiebre_01 mantienen evaluaciones independientes."""
    created_ids: list[str] = []
    try:
        with TestClient(app) as client:
            s1 = client.post(
                "/sessions",
                json={"case_id": "caso_fiebre_01", "difficulty": "facil"},
            ).json()["id"]
            created_ids.append(s1)

            s2 = client.post(
                "/sessions",
                json={"case_id": "caso_fiebre_01", "difficulty": "dificil"},
            ).json()["id"]
            created_ids.append(s2)

            for action_type, target_id in (
                ("revelar_evidencia", "ev_fiebre_alta"),
                ("revelar_evidencia", "ev_dolor_retroocular"),
                ("revelar_evidencia", "ev_mialgias_artralgias"),
                ("revelar_antecedente", "ant_viaje_zona_endemica"),
                ("revelar_evidencia", "ev_prueba_rapida_covid"),
            ):
                r = client.post(
                    f"/sessions/{s2}/actions",
                    json={"action_type": action_type, "target_id": target_id},
                )
                assert r.status_code == 200

            s1_state = client.get(f"/sessions/{s1}").json()
            s2_state = client.get(f"/sessions/{s2}").json()

            assert s1_state["bitacora"] == []
            assert all(
                c["estado"] == "evidencia_insuficiente"
                for c in s1_state["evaluacion_prolog"]
            )
            for item in s1_state["acciones_disponibles"]["signo"]:
                assert item["revelado"] is False

            s2_eval = {c["id"]: c for c in s2_state["evaluacion_prolog"]}
            assert s2_eval["dengue"]["estado"] == "compatible"
            assert s2_eval["covid_19"]["estado"] == "descartada"
    finally:
        _cleanup_sessions(created_ids)


def test_session_action_validations_idempotency_and_closed_conflict() -> None:
    """Valida 404 (sesión/target), idempotencia sin duplicados y 409 en sesión cerrada."""
    created_ids: list[str] = []
    try:
        with TestClient(app) as client:
            missing_case = client.post(
                "/sessions",
                json={"case_id": "caso_inexistente", "difficulty": "normal"},
            )
            assert missing_case.status_code == 404

            missing_ses = client.get("/sessions/00000000-0000-0000-0000-000000000099")
            assert missing_ses.status_code == 404

            session_id = client.post(
                "/sessions",
                json={"case_id": "caso_fiebre_01", "difficulty": "dificil"},
            ).json()["id"]
            created_ids.append(session_id)

            bad_target = client.post(
                f"/sessions/{session_id}/actions",
                json={
                    "action_type": "revelar_evidencia",
                    "target_id": "ev_no_existe",
                },
            )
            assert bad_target.status_code == 404

            first_reveal = client.post(
                f"/sessions/{session_id}/actions",
                json={
                    "action_type": "revelar_evidencia",
                    "target_id": "ev_fiebre_alta",
                    "idempotency_key": "k1",
                },
            )
            assert first_reveal.status_code == 200
            assert first_reveal.json()["already_revealed"] is False
            assert len(first_reveal.json()["session"]["bitacora"]) == 1

            retry_reveal = client.post(
                f"/sessions/{session_id}/actions",
                json={
                    "action_type": "revelar_evidencia",
                    "target_id": "ev_fiebre_alta",
                    "idempotency_key": "k1",
                },
            )
            assert retry_reveal.status_code == 200
            assert retry_reveal.json()["already_revealed"] is True
            assert len(retry_reveal.json()["session"]["bitacora"]) == 1

            with SessionLocal() as db:
                row = db.get(Session, UUID(session_id))
                assert row is not None
                row.status = "closed"
                row.finished_at = datetime.now(timezone.utc)
                db.commit()

            closed_attempt = client.post(
                f"/sessions/{session_id}/actions",
                json={
                    "action_type": "revelar_evidencia",
                    "target_id": "ev_dolor_retroocular",
                },
            )
            assert closed_attempt.status_code == 409
    finally:
        _cleanup_sessions(created_ids)
