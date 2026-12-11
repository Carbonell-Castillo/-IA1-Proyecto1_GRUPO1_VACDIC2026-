"""Integración de pistas progresivas, cupos, bitácora e aislamiento por sesión."""

from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session as OrmSession

from app.db import SessionLocal
from app.main import app
from app.models import (
    Evidence,
    RiskFactor,
    Session as SessionModel,
    SessionAction,
    Statement,
)
from app.services.prolog_engine import prolog_engine


def _cleanup(session_ids: list[str]) -> None:
    with SessionLocal() as db:
        for session_id in session_ids:
            row = db.get(SessionModel, UUID(session_id))
            if row is not None:
                db.delete(row)
        db.commit()


def _create_session(client: TestClient, difficulty: str = "normal") -> str:
    response = client.post(
        "/sessions",
        json={"case_id": "caso_fiebre_01", "difficulty": difficulty},
    )
    assert response.status_code == 201, response.text
    return response.json()["id"]


def _session_hint_rows(session_id: str) -> list[SessionAction]:
    with SessionLocal() as db:
        return list(
            db.scalars(
                select(SessionAction)
                .where(
                    SessionAction.session_id == UUID(session_id),
                    SessionAction.action_type == "request_hint",
                )
                .order_by(SessionAction.sequence_order)
            ).all()
        )


def _assert_persisted_count(session_id: str, expected: int) -> None:
    with SessionLocal() as db:
        session = db.get(SessionModel, UUID(session_id))
        assert session is not None
        assert session.hints_used == expected
        rows = db.scalars(
            select(SessionAction).where(
                SessionAction.session_id == UUID(session_id),
                SessionAction.action_type == "request_hint",
            )
        ).all()
        assert len(rows) == expected


def _reveal_all_catalog_items(session_id: str, case_id: str) -> None:
    """Marca el catálogo como revelado sin ejecutar resultados clínicos de prueba."""
    with SessionLocal() as db:
        session = db.get(SessionModel, UUID(session_id))
        assert session is not None
        sequence = 0
        for model, action_type in (
            (Evidence, "reveal_evidence"),
            (RiskFactor, "reveal_risk"),
            (Statement, "reveal_statement"),
        ):
            items = db.scalars(select(model).where(model.case_id == case_id)).all()
            for item in items:
                if item.visible_inicio:
                    continue
                sequence += 1
                db.add(
                    SessionAction(
                        session_id=session.id,
                        action_type=action_type,
                        target_id=item.id,
                        sequence_order=sequence,
                    )
                )
        db.commit()


def test_hint_budget_persists_and_scores_each_difficulty() -> None:
    """Solo las pistas útiles consumen y la bitácora es la fuente del puntaje O02."""
    created_ids: list[str] = []
    budgets = (("facil", 5), ("normal", 3), ("dificil", 1))
    try:
        with TestClient(app) as client:
            for difficulty, limit in budgets:
                session_id = _create_session(client, difficulty)
                created_ids.append(session_id)
                suggested_targets: list[str] = []

                for number in range(1, limit + 1):
                    response = client.post(f"/sessions/{session_id}/hint")
                    assert response.status_code == 200, response.text
                    hint = response.json()
                    assert hint["estado_pista"] == "pista_disponible"
                    assert hint["numero_pista"] == number
                    assert hint["hints_used"] == number
                    assert hint["hints_limit"] == limit
                    assert hint["hints_remaining"] == limit - number
                    assert hint["puntuacion"]["pistas"] == number
                    assert hint["puntuacion"]["puntaje_investigacion"] == 100 - 10 * number
                    if number == 1:
                        assert hint["tipo_pista"] == "orientacion"
                        assert hint["accion_sugerida"] is None
                    else:
                        assert hint["tipo_pista"] == "accion_sugerida"
                        assert hint["accion_sugerida"] is not None
                        suggested_targets.append(
                            hint["accion_sugerida"]["target_id"]
                        )

                if len(suggested_targets) > 1:
                    assert len(set(suggested_targets)) == 1

                rows = _session_hint_rows(session_id)
                assert [row.target_id for row in rows] == [
                    f"pista_{number}" for number in range(1, limit + 1)
                ]
                _assert_persisted_count(session_id, limit)

                exhausted = client.post(f"/sessions/{session_id}/hint")
                assert exhausted.status_code == 200
                exhausted_data = exhausted.json()
                assert exhausted_data["estado_pista"] == "cupo_agotado"
                assert exhausted_data["hints_used"] == limit
                assert exhausted_data["hints_remaining"] == 0
                assert exhausted_data["puntuacion"]["pistas"] == limit
                _assert_persisted_count(session_id, limit)

                recovered = client.get(f"/sessions/{session_id}")
                assert recovered.status_code == 200
                assert recovered.json()["hints_used"] == limit
                assert recovered.json()["hints_limit"] == limit
                assert recovered.json()["puntuacion"]["pistas"] == limit
    finally:
        _cleanup(created_ids)


def test_progression_uses_only_reveals_from_each_session() -> None:
    """Una revelación entre pistas cambia A, pero no cambia la sugerencia de B."""
    created_ids: list[str] = []
    try:
        with TestClient(app) as client:
            session_a = _create_session(client)
            session_b = _create_session(client)
            created_ids.extend((session_a, session_b))

            first_a = client.post(f"/sessions/{session_a}/hint").json()
            first_b = client.post(f"/sessions/{session_b}/hint").json()
            assert first_a["tipo_pista"] == first_b["tipo_pista"] == "orientacion"

            reveal = client.post(
                f"/sessions/{session_a}/actions",
                json={
                    "action_type": "revelar_evidencia",
                    "target_id": "ev_fiebre_alta",
                },
            )
            assert reveal.status_code == 200, reveal.text

            second_a = client.post(f"/sessions/{session_a}/hint").json()
            second_b = client.post(f"/sessions/{session_b}/hint").json()
            assert second_a["tipo_pista"] == second_b["tipo_pista"] == "accion_sugerida"
            assert second_a["objetivo_sugerido"] != "ev_fiebre_alta"
            assert second_b["objetivo_sugerido"] == "ev_fiebre_alta"
            assert second_a["objetivo_sugerido"] != second_b["objetivo_sugerido"]
            assert second_a["hints_used"] == second_b["hints_used"] == 2
            _assert_persisted_count(session_a, 2)
            _assert_persisted_count(session_b, 2)
    finally:
        _cleanup(created_ids)


def test_retrying_same_hint_request_returns_saved_response_without_double_charge() -> None:
    created_ids: list[str] = []
    try:
        with TestClient(app) as client:
            session_id = _create_session(client, "normal")
            created_ids.append(session_id)
            request_key = "hint-retry-same-request"

            first = client.post(
                f"/sessions/{session_id}/hint",
                json={"idempotency_key": request_key},
            )
            assert first.status_code == 200, first.text
            first_data = first.json()
            assert first_data["tipo_pista"] == "orientacion"
            assert first_data["numero_pista"] == 1
            assert first_data["hints_used"] == 1
            assert first_data["puntuacion"]["pistas"] == 1
            assert first_data["puntuacion"]["puntaje_investigacion"] == 90

            retry = client.post(
                f"/sessions/{session_id}/hint",
                json={"idempotency_key": request_key},
            )
            assert retry.status_code == 200, retry.text
            assert retry.json() == first_data
            _assert_persisted_count(session_id, 1)
            rows = _session_hint_rows(session_id)
            assert len(rows) == 1
            assert rows[0].idempotency_key == request_key
            assert rows[0].response_payload == first_data

            next_request = client.post(
                f"/sessions/{session_id}/hint",
                json={"idempotency_key": "hint-next-intentional-request"},
            )
            assert next_request.status_code == 200, next_request.text
            next_data = next_request.json()
            assert next_data["tipo_pista"] == "accion_sugerida"
            assert next_data["numero_pista"] == 2
            assert next_data["hints_used"] == 2
            assert next_data["puntuacion"]["pistas"] == 2
            assert next_data["puntuacion"]["puntaje_investigacion"] == 80
            _assert_persisted_count(session_id, 2)
    finally:
        _cleanup(created_ids)


def test_no_pending_actions_and_closed_session_do_not_consume_hints() -> None:
    created_ids: list[str] = []
    try:
        with TestClient(app) as client:
            exhausted_catalog_id = _create_session(client)
            created_ids.append(exhausted_catalog_id)
            _reveal_all_catalog_items(exhausted_catalog_id, "caso_fiebre_01")

            no_actions = client.post(f"/sessions/{exhausted_catalog_id}/hint")
            assert no_actions.status_code == 200
            no_actions_data = no_actions.json()
            assert no_actions_data["estado_pista"] == "sin_acciones_pendientes"
            assert no_actions_data["tipo_pista"] == "sin_pista_disponible"
            assert no_actions_data["hints_used"] == 0
            assert no_actions_data["hints_remaining"] == 3
            assert no_actions_data["accion_sugerida"] is None
            _assert_persisted_count(exhausted_catalog_id, 0)

            closed_id = _create_session(client)
            created_ids.append(closed_id)
            closed = client.post(
                f"/sessions/{closed_id}/finish",
                json={"user_diagnosis": "dengue", "idempotency_key": f"finish:{closed_id}"},
            )
            assert closed.status_code == 200, closed.text

            closed_hint = client.post(f"/sessions/{closed_id}/hint")
            assert closed_hint.status_code == 409
            _assert_persisted_count(closed_id, 0)
    finally:
        _cleanup(created_ids)


def test_concurrent_hints_with_one_remaining_unit_consume_once() -> None:
    created_ids: list[str] = []
    try:
        with TestClient(app) as client:
            session_id = _create_session(client, "dificil")
            created_ids.append(session_id)

        barrier = Barrier(2)

        def request_hint(request_number: int) -> dict[str, object]:
            barrier.wait(timeout=10)
            with TestClient(app) as local_client:
                response = local_client.post(
                    f"/sessions/{session_id}/hint",
                    json={"idempotency_key": f"concurrent-hint-{request_number}"},
                )
                assert response.status_code == 200, response.text
                return response.json()

        with ThreadPoolExecutor(max_workers=2) as pool:
            responses = list(pool.map(request_hint, range(2)))

        assert sorted(str(response["estado_pista"]) for response in responses) == [
            "cupo_agotado",
            "pista_disponible",
        ]
        assert all(response["hints_used"] == 1 for response in responses)
        _assert_persisted_count(session_id, 1)
    finally:
        _cleanup(created_ids)


def test_prolog_failure_does_not_partially_consume_a_hint(monkeypatch) -> None:
    created_ids: list[str] = []
    try:
        with TestClient(app) as client:
            session_id = _create_session(client)
            created_ids.append(session_id)

        def fail_suggestion(**_kwargs):
            raise RuntimeError("prolog unavailable")

        monkeypatch.setattr(prolog_engine, "sugerir_pista", fail_suggestion)
        with TestClient(app, raise_server_exceptions=False) as client:
            response = client.post(f"/sessions/{session_id}/hint")
        assert response.status_code == 500
        _assert_persisted_count(session_id, 0)
    finally:
        _cleanup(created_ids)


def test_persistence_failure_rolls_back_counter_and_hint_action(monkeypatch) -> None:
    created_ids: list[str] = []
    try:
        with TestClient(app) as client:
            session_id = _create_session(client)
            created_ids.append(session_id)

        original_flush = OrmSession.flush

        def flush_then_fail(self, *args, **kwargs):
            has_hint = any(
                isinstance(item, SessionAction) and item.action_type == "request_hint"
                for item in self.new
            )
            result = original_flush(self, *args, **kwargs)
            if has_hint:
                raise RuntimeError("database commit failed")
            return result

        monkeypatch.setattr(OrmSession, "flush", flush_then_fail)
        with TestClient(app, raise_server_exceptions=False) as client:
            response = client.post(f"/sessions/{session_id}/hint")
        assert response.status_code == 500
        _assert_persisted_count(session_id, 0)
    finally:
        _cleanup(created_ids)


def test_statement_hint_keeps_pending_text_and_value_hidden_until_revealed() -> None:
    """La segunda pista nombra la acción con una etiqueta neutral; texto y valor siguen ocultos."""
    created_ids: list[str] = []
    target_id = "dec_prueba_previa_negativa"
    try:
        with TestClient(app) as client:
            session_id = _create_session(client)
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
                    assert response.status_code == 200, response.text

            orientation = client.post(f"/sessions/{session_id}/hint").json()
            assert orientation["tipo_pista"] == "orientacion"
            hint_response = client.post(f"/sessions/{session_id}/hint")
            assert hint_response.status_code == 200
            hint_data = hint_response.json()
            assert hint_data["tipo_pista"] == "accion_sugerida"
            assert hint_data["objetivo_sugerido"] == target_id
            assert hint_data["accion_sugerida"]["etiqueta_accion"] == (
                "Interrogar al paciente sobre una prueba previa"
            )
            assert "resultado" not in hint_data
            assert "valor_declarado" not in hint_data
            assert "texto" not in hint_data
            visible_hint = " ".join(
                [hint_data["mensaje"], hint_data["accion_sugerida"]["etiqueta_accion"]]
            ).lower()
            for hidden_detail in ("negativa", "negativo", "ns1", "dengue"):
                assert hidden_detail not in visible_hint

            still_hidden = client.get(f"/sessions/{session_id}").json()
            pending_statement = next(
                item
                for item in still_hidden["acciones_disponibles"]["declaracion"]
                if item["id"] == target_id
            )
            assert pending_statement["revelado"] is False
            assert "texto" not in pending_statement
            assert "valor_declarado" not in pending_statement

            reveal = client.post(
                f"/sessions/{session_id}/actions",
                json={"action_type": "revelar_declaracion", "target_id": target_id},
            )
            assert reveal.status_code == 200
            revealed = next(
                item
                for item in reveal.json()["session"]["acciones_disponibles"]["declaracion"]
                if item["id"] == target_id
            )
            assert revealed["revelado"] is True
            assert "dengue era negativo" in revealed["texto"]
            assert revealed["valor_declarado"] == "negativo"
    finally:
        _cleanup(created_ids)
