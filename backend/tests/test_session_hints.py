"""Integración de pistas básicas con las revelaciones reales de cada sesión."""

from uuid import UUID

from fastapi.testclient import TestClient

from app.db import SessionLocal
from app.main import app
from app.models import Session as SessionModel


def _cleanup(session_ids: list[str]) -> None:
    with SessionLocal() as db:
        for session_id in session_ids:
            row = db.get(SessionModel, UUID(session_id))
            if row is not None:
                db.delete(row)
        db.commit()


def test_hint_suggests_pending_action_then_changes_and_reports_exhaustion() -> None:
    """La pista solo nombra acciones pendientes y el API distingue catálogo agotado."""
    created_ids: list[str] = []
    try:
        with TestClient(app) as client:
            created = client.post(
                "/sessions",
                json={"case_id": "caso_fiebre_01", "difficulty": "normal"},
            )
            assert created.status_code == 201
            session_id = created.json()["id"]
            created_ids.append(session_id)

            first = client.post(f"/sessions/{session_id}/hint")
            assert first.status_code == 200
            first_hint = first.json()
            assert first_hint["tipo_pista"] == "accion_sugerida"
            assert first_hint["regla_id"] == "r_pista_accion_pendiente"
            assert first_hint["accion_sugerida"]["target_id"] == first_hint[
                "objetivo_sugerido"
            ]
            assert "resultado" not in first_hint
            assert "diagnostico" not in first_hint
            assert "dengue" not in first_hint["mensaje"].lower()

            action = first_hint["accion_sugerida"]
            reveal = client.post(
                f"/sessions/{session_id}/actions",
                json={
                    "action_type": action["action_type"],
                    "target_id": action["target_id"],
                },
            )
            assert reveal.status_code == 200

            second = client.post(f"/sessions/{session_id}/hint")
            assert second.status_code == 200
            second_hint = second.json()
            assert second_hint["tipo_pista"] == "accion_sugerida"
            assert second_hint["objetivo_sugerido"] != first_hint["objetivo_sugerido"]
            assert "resultado" not in second_hint

            latest = client.get(f"/sessions/{session_id}")
            assert latest.status_code == 200
            groups = latest.json()["acciones_disponibles"]
            for items in groups.values():
                for item in items:
                    if item["revelado"]:
                        continue
                    revealed = client.post(
                        f"/sessions/{session_id}/actions",
                        json={
                            "action_type": item["action_type"],
                            "target_id": item["id"],
                        },
                    )
                    assert revealed.status_code == 200

            exhausted = client.post(f"/sessions/{session_id}/hint")
            assert exhausted.status_code == 200
            assert exhausted.json() == {
                "session_id": session_id,
                "tipo_pista": "sin_pista_disponible",
                "objetivo_sugerido": None,
                "regla_id": "r_pista_sin_disponible",
                "mensaje": "No hay acciones pendientes para esta sesión.",
                "accion_sugerida": None,
            }
    finally:
        _cleanup(created_ids)


def test_statement_hint_uses_neutral_text_until_action_is_revealed() -> None:
    """La etiqueta no anticipa el resultado y el hallazgo aparece tras revelarlo."""
    created_ids: list[str] = []
    target_id = "dec_prueba_previa_negativa"
    try:
        with TestClient(app) as client:
            created = client.post(
                "/sessions",
                json={"case_id": "caso_fiebre_01", "difficulty": "normal"},
            )
            assert created.status_code == 201
            session_id = created.json()["id"]
            created_ids.append(session_id)

            initial = client.get(f"/sessions/{session_id}")
            assert initial.status_code == 200
            for items in initial.json()["acciones_disponibles"].values():
                for item in items:
                    if item["revelado"] or item["id"] == target_id:
                        continue
                    response = client.post(
                        f"/sessions/{session_id}/actions",
                        json={
                            "action_type": item["action_type"],
                            "target_id": item["id"],
                        },
                    )
                    assert response.status_code == 200

            hint = client.post(f"/sessions/{session_id}/hint")
            assert hint.status_code == 200
            hint_data = hint.json()
            assert hint_data["tipo_pista"] == "accion_sugerida"
            assert hint_data["objetivo_sugerido"] == target_id
            assert hint_data["accion_sugerida"]["etiqueta_accion"] == (
                "Interrogar al paciente sobre una prueba previa"
            )
            visible_hint = " ".join(
                [hint_data["mensaje"], hint_data["accion_sugerida"]["etiqueta_accion"]]
            ).lower()
            for hidden_detail in ("negativa", "negativo", "ns1", "dengue"):
                assert hidden_detail not in visible_hint

            reveal = client.post(
                f"/sessions/{session_id}/actions",
                json={
                    "action_type": "revelar_declaracion",
                    "target_id": target_id,
                },
            )
            assert reveal.status_code == 200
            revealed = next(
                item
                for item in reveal.json()["session"]["acciones_disponibles"]["declaracion"]
                if item["id"] == target_id
            )
            assert revealed["revelado"] is True
            assert revealed["texto"] == (
                "El paciente refiere que ayer en una clínica particular le "
                "indicaron que su antígeno NS1 de dengue era negativo."
            )
            assert revealed["valor_declarado"] == "negativo"
    finally:
        _cleanup(created_ids)
