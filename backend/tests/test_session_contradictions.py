"""Integración de contradicciones con el contexto revelado de cada sesión."""

from uuid import UUID

from fastapi.testclient import TestClient
from sqlalchemy import select

from app.db import SessionLocal
from app.main import app
from app.models import Session as SessionModel, Statement


def _cleanup(session_ids: list[str]) -> None:
    with SessionLocal() as db:
        for session_id in session_ids:
            row = db.get(SessionModel, UUID(session_id))
            if row is not None:
                db.delete(row)
        db.commit()


def test_revealed_contradictions_are_session_scoped() -> None:
    """Las contradicciones aparecen al revelar datos y no cruzan entre sesiones."""
    created_ids: list[str] = []
    try:
        with TestClient(app) as client:
            session_a_response = client.post(
                "/sessions",
                json={"case_id": "caso_fiebre_01", "difficulty": "normal"},
            )
            assert session_a_response.status_code == 201
            session_a = session_a_response.json()["id"]
            created_ids.append(session_a)

            session_b_response = client.post(
                "/sessions",
                json={"case_id": "caso_fiebre_01", "difficulty": "normal"},
            )
            assert session_b_response.status_code == 201
            session_b = session_b_response.json()["id"]
            created_ids.append(session_b)

            initial = client.get(f"/sessions/{session_a}").json()
            assert initial["contradicciones"] == []

            first_statement = client.post(
                f"/sessions/{session_a}/actions",
                json={
                    "action_type": "revelar_declaracion",
                    "target_id": "dec_niega_viaje",
                },
            )
            assert first_statement.status_code == 200
            assert first_statement.json()["session"]["contradicciones"] == []

            second_statement = client.post(
                f"/sessions/{session_a}/actions",
                json={
                    "action_type": "revelar_declaracion",
                    "target_id": "dec_familiar_viaje",
                },
            )
            assert second_statement.status_code == 200
            after_declarations = second_statement.json()["session"]["contradicciones"]
            assert after_declarations == [
                {
                    "tipo": "declaracion_vs_declaracion",
                    "id_1": "dec_familiar_viaje",
                    "id_2": "dec_niega_viaje",
                    "motivo": "afirmaciones_opuestas_mismo_momento",
                    "regla_id": "r_contr_dec_vs_dec",
                }
            ]

            fever_statement = client.post(
                f"/sessions/{session_a}/actions",
                json={
                    "action_type": "revelar_declaracion",
                    "target_id": "dec_niega_fiebre_actual",
                },
            )
            assert fever_statement.status_code == 200
            before_evidence = fever_statement.json()["session"]["contradicciones"]
            assert len(before_evidence) == 1

            fever_evidence = client.post(
                f"/sessions/{session_a}/actions",
                json={
                    "action_type": "revelar_evidencia",
                    "target_id": "ev_fiebre_alta",
                },
            )
            assert fever_evidence.status_code == 200
            after_evidence = fever_evidence.json()["session"]["contradicciones"]
            assert after_evidence == [
                {
                    "tipo": "declaracion_vs_declaracion",
                    "id_1": "dec_familiar_viaje",
                    "id_2": "dec_niega_viaje",
                    "motivo": "afirmaciones_opuestas_mismo_momento",
                    "regla_id": "r_contr_dec_vs_dec",
                },
                {
                    "tipo": "declaracion_vs_evidencia",
                    "id_1": "dec_niega_fiebre_actual",
                    "id_2": "ev_fiebre_alta",
                    "motivo": "declaracion_opuesta_a_evidencia_revelada",
                    "regla_id": "r_contr_dec_vs_ev",
                },
            ]

            q04_statement = client.post(
                f"/sessions/{session_a}/actions",
                json={
                    "action_type": "revelar_declaracion",
                    "target_id": "dec_prueba_previa_negativa",
                },
            )
            assert q04_statement.status_code == 200
            assert len(q04_statement.json()["session"]["contradicciones"]) == 2

            q04_evidence = client.post(
                f"/sessions/{session_a}/actions",
                json={
                    "action_type": "revelar_evidencia",
                    "target_id": "ev_ns1_dengue",
                },
            )
            assert q04_evidence.status_code == 200
            after_q04 = q04_evidence.json()["session"]["contradicciones"]
            assert after_q04[-1] == {
                "tipo": "declaracion_vs_evidencia",
                "id_1": "dec_prueba_previa_negativa",
                "id_2": "ev_ns1_dengue",
                "motivo": "contraste_diferido_documentado_q04",
                "regla_id": "r_contr_dec_vs_ev",
            }

            untouched_session = client.get(f"/sessions/{session_b}")
            assert untouched_session.status_code == 200
            assert untouched_session.json()["contradicciones"] == []
    finally:
        _cleanup(created_ids)


def test_uninterpretable_statement_moments_remain_revealed() -> None:
    """Null y texto sin día no interrumpen la API ni inventan una comparación."""
    created_ids: list[str] = []
    original_moments: dict[str, str | None] = {}
    statement_moments = {
        "dec_niega_viaje": None,
        "dec_familiar_viaje": "relato de una visita anterior",
    }
    try:
        with TestClient(app) as client:
            created = client.post(
                "/sessions",
                json={"case_id": "caso_fiebre_01", "difficulty": "normal"},
            )
            assert created.status_code == 201
            session_id = created.json()["id"]
            created_ids.append(session_id)

            with SessionLocal() as db:
                for statement_id, moment in statement_moments.items():
                    statement = db.scalar(
                        select(Statement).where(
                            Statement.case_id == "caso_fiebre_01",
                            Statement.id == statement_id,
                        )
                    )
                    assert statement is not None
                    original_moments[statement_id] = statement.momento_temporal
                    statement.momento_temporal = moment
                db.commit()

            for statement_id, expected_moment in statement_moments.items():
                response = client.post(
                    f"/sessions/{session_id}/actions",
                    json={
                        "action_type": "revelar_declaracion",
                        "target_id": statement_id,
                    },
                )
                assert response.status_code == 200
                session_data = response.json()["session"]
                revealed = {
                    item["id"]: item
                    for item in session_data["acciones_disponibles"]["declaracion"]
                }[statement_id]
                assert revealed["revelado"] is True
                assert revealed["momento_temporal"] == expected_moment
                assert session_data["contradicciones"] == []
    finally:
        if original_moments:
            with SessionLocal() as db:
                for statement_id, moment in original_moments.items():
                    statement = db.scalar(
                        select(Statement).where(
                            Statement.case_id == "caso_fiebre_01",
                            Statement.id == statement_id,
                        )
                    )
                    if statement is not None:
                        statement.momento_temporal = moment
                db.commit()
        _cleanup(created_ids)
