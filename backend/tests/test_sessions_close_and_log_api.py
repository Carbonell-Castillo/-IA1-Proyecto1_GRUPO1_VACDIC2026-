"""Pruebas exhaustivas de bitácora, antifuga, concurrencia, cierre e informe inmutable (#14)."""

import json
from concurrent.futures import ThreadPoolExecutor
from uuid import UUID

from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.db import SessionLocal
from app.main import app
from app.models import Case, Session, SessionAction, SessionReport

DENGUE_CLOSURE_STEPS = (
    ("revelar_evidencia", "ev_fiebre_alta"),
    ("revelar_evidencia", "ev_dolor_retroocular"),
    ("revelar_evidencia", "ev_mialgias_artralgias"),
    ("revelar_antecedente", "ant_viaje_zona_endemica"),
    ("revelar_evidencia", "ev_ns1_dengue"),
    ("revelar_evidencia", "ev_dolor_abdominal_intenso"),
)

UNREVEALED_ACTION_IDS = (
    "ev_ns1_dengue",
    "ant_viaje_zona_endemica",
)

HIDDEN_CONTENT_SPOILERS = (
    "dengue_grave_fuga_plasmatica",
    "dolor abdominal intenso",
    "suero",
    "92000",
)


def _cleanup(session_ids: list[str]) -> None:
    with SessionLocal() as db:
        for sid in session_ids:
            row = db.get(Session, UUID(sid))
            if row is not None:
                db.delete(row)
        db.commit()


def test_session_actions_log_idempotency_and_zero_leaks_while_open() -> None:
    """Bitácora, actions_count exacto sin inflado por reintentos y cero fuga en sesión open."""
    created_ids: list[str] = []
    try:
        with TestClient(app) as client:
            open_resp = client.post(
                "/sessions",
                json={"case_id": "caso_fiebre_01", "difficulty": "normal"},
            )
            assert open_resp.status_code == 201
            session_id = open_resp.json()["id"]
            created_ids.append(session_id)

            for action_type, target_id in DENGUE_CLOSURE_STEPS[:3]:
                act_resp = client.post(
                    f"/sessions/{session_id}/actions",
                    json={"action_type": action_type, "target_id": target_id},
                )
                assert act_resp.status_code == 200

            # Reintento idempotente de una acción ya revelada: no debe inflar actions_count.
            dup_resp = client.post(
                f"/sessions/{session_id}/actions",
                json={"action_type": "revelar_evidencia", "target_id": "ev_fiebre_alta"},
            )
            assert dup_resp.status_code == 200
            assert dup_resp.json()["already_revealed"] is True

            actions_resp = client.get(f"/sessions/{session_id}/actions")
            assert actions_resp.status_code == 200
            actions_body = actions_resp.json()

            assert actions_body["session_id"] == session_id
            assert actions_body["case_id"] == "caso_fiebre_01"
            assert actions_body["status"] == "open"
            assert actions_body["finished_at"] is None
            assert actions_body["duration_seconds"] is None
            assert actions_body["actions_count"] == 3
            assert [a["sequence_order"] for a in actions_body["actions"]] == [1, 2, 3]
            assert [a["target_id"] for a in actions_body["actions"]] == [
                "ev_fiebre_alta",
                "ev_dolor_retroocular",
                "ev_mialgias_artralgias",
            ]
            for entry in actions_body["actions"]:
                assert entry["id"]
                assert entry["created_at"]

            detail_resp = client.get(f"/sessions/{session_id}")
            assert detail_resp.status_code == 200
            detail_body = detail_resp.json()
            assert detail_body["actions_count"] == 3
            assert detail_body["has_report"] is False
            assert detail_body["resumen_cierre"] is None

            list_resp = client.get(
                "/sessions", params={"status": "open", "case_id": "caso_fiebre_01"}
            )
            assert list_resp.status_code == 200
            matching = [row for row in list_resp.json()["items"] if row["id"] == session_id]
            assert len(matching) == 1
            assert matching[0]["actions_count"] == 3
            assert matching[0]["has_report"] is False
            assert matching[0]["user_diagnosis"] is None
            assert matching[0]["engine_diagnosis"] is None
            assert matching[0]["outcome"] is None
            assert "reference_diagnosis" not in matching[0]

            # Cero fuga de elementos ocultos, reference_diagnosis ni outcome mientras siga open.
            for raw_text in (actions_resp.text.lower(), list_resp.text.lower()):
                for forbidden in (
                    *UNREVEALED_ACTION_IDS,
                    *HIDDEN_CONTENT_SPOILERS,
                    "reference_diagnosis",
                    '"acierto"',
                ):
                    assert forbidden not in raw_text

            eval_and_log_text = (
                json.dumps(detail_body["evaluacion_prolog"])
                + json.dumps(detail_body["bitacora"])
            ).lower()
            for forbidden in (*UNREVEALED_ACTION_IDS, *HIDDEN_CONTENT_SPOILERS):
                assert forbidden not in eval_and_log_text

            detail_raw = detail_resp.text.lower()
            for forbidden in (*HIDDEN_CONTENT_SPOILERS, "reference_diagnosis", '"acierto"'):
                assert forbidden not in detail_raw

            # GET /sessions/{id}/report sobre sesión abierta -> 409 sin datos ocultos.
            open_report_resp = client.get(f"/sessions/{session_id}/report")
            assert open_report_resp.status_code == 409
            for forbidden in (*UNREVEALED_ACTION_IDS, *HIDDEN_CONTENT_SPOILERS):
                assert forbidden not in open_report_resp.text.lower()
    finally:
        _cleanup(created_ids)


def test_finish_session_persists_immutable_report_and_blocks_post_close_actions() -> None:
    """POST /finish cierra la sesión, persiste informe inmutable y bloquea nuevas acciones."""
    created_ids: list[str] = []
    try:
        with TestClient(app) as client:
            create_resp = client.post(
                "/sessions",
                json={"case_id": "caso_fiebre_01", "difficulty": "facil"},
            )
            assert create_resp.status_code == 201
            session_id = create_resp.json()["id"]
            created_ids.append(session_id)

            for action_type, target_id in DENGUE_CLOSURE_STEPS:
                res = client.post(
                    f"/sessions/{session_id}/actions",
                    json={"action_type": action_type, "target_id": target_id},
                )
                assert res.status_code == 200

            # Cierre válido con nota clínica.
            finish_resp = client.post(
                f"/sessions/{session_id}/finish",
                json={
                    "user_diagnosis": "dengue",
                    "clinical_notes": "Cuadro febril con NS1 positivo, viaje reciente y signo de alarma abdominal.",
                    "idempotency_key": f"finish:{session_id}:1",
                },
            )
            assert finish_resp.status_code == 200
            finish_body = finish_resp.json()
            assert finish_body["already_closed"] is False

            report = finish_body["report"]
            assert report["session_id"] == session_id
            assert report["case_id"] == "caso_fiebre_01"
            assert report["status"] == "closed"
            assert report["started_at"]
            assert report["finished_at"]
            assert isinstance(report["duration_seconds"], int)
            assert report["duration_seconds"] >= 0
            assert report["actions_count"] == 6
            assert report["user_diagnosis"] == "dengue"
            assert report["engine_diagnosis"] == "dengue"
            assert report["reference_diagnosis"] == "dengue"
            assert report["outcome"] == "acierto"
            assert report["referral_required"] is True
            assert "r_comp_dengue_ns1" in report["activated_rules"]
            assert len(report["bitacora"]) == 6
            assert [b["sequence_order"] for b in report["bitacora"]] == [1, 2, 3, 4, 5, 6]

            # GET /cases refleja estado resuelto con last_closed_session_id.
            cases_resp = client.get("/cases")
            assert cases_resp.status_code == 200
            fiebre_case = next(
                item for item in cases_resp.json()["items"] if item["id"] == "caso_fiebre_01"
            )
            assert fiebre_case["estado"] == "resuelto"
            assert fiebre_case["last_closed_session_id"] == session_id

            # POST /actions después de cerrar -> 409 Conflict sin insertar filas nuevas.
            post_close_action = client.post(
                f"/sessions/{session_id}/actions",
                json={"action_type": "revelar_evidencia", "target_id": "ev_anosmia"},
            )
            assert post_close_action.status_code == 409

            with SessionLocal() as db:
                db_actions_count = db.scalar(
                    select(func.count(SessionAction.id)).where(
                        SessionAction.session_id == UUID(session_id)
                    )
                )
                assert db_actions_count == 6

            # Editar el título del caso después del cierre NO altera el informe persistido.
            original_title = report["case_title"]
            with SessionLocal() as db:
                case_row = db.get(Case, "caso_fiebre_01")
                assert case_row is not None
                case_row.titulo = "Titulo Editado Temporalmente"
                db.commit()

            try:
                report_resp_1 = client.get(f"/sessions/{session_id}/report")
                report_resp_2 = client.get(f"/sessions/{session_id}/report")
                assert report_resp_1.status_code == 200
                assert report_resp_2.status_code == 200
                assert report_resp_1.json() == report_resp_2.json()
                persisted_report = report_resp_1.json()
                assert persisted_report["case_title"] == original_title
                assert persisted_report["started_at"] == report["started_at"]
                assert persisted_report["finished_at"] == report["finished_at"]
                assert persisted_report["duration_seconds"] == report["duration_seconds"]
                assert persisted_report["actions_count"] == 6
                assert persisted_report["user_diagnosis"] == "dengue"
                assert persisted_report["bitacora"] == report["bitacora"]
            finally:
                with SessionLocal() as db:
                    case_row = db.get(Case, "caso_fiebre_01")
                    if case_row is not None:
                        case_row.titulo = original_title
                        db.commit()
    finally:
        _cleanup(created_ids)


def test_concurrent_finish_with_mixed_diagnoses_is_strictly_idempotent() -> None:
    """4 cierres concurrentes con diagnósticos distintos responden 200 y conservan 1 solo informe."""
    created_ids: list[str] = []
    try:
        with TestClient(app) as client:
            create_resp = client.post(
                "/sessions",
                json={"case_id": "caso_fiebre_01", "difficulty": "dificil"},
            )
            assert create_resp.status_code == 201
            session_id = create_resp.json()["id"]
            created_ids.append(session_id)

            client.post(
                f"/sessions/{session_id}/actions",
                json={"action_type": "revelar_evidencia", "target_id": "ev_fiebre_alta"},
            )

            diagnoses = ["dengue", "covid_19", "dengue", "covid_19"]

            def _call_finish(idx: int) -> tuple[int, dict]:
                with TestClient(app) as worker_client:
                    r = worker_client.post(
                        f"/sessions/{session_id}/finish",
                        json={
                            "user_diagnosis": diagnoses[idx],
                            "clinical_notes": f"Intento {idx}",
                            "idempotency_key": f"mix-{idx}",
                        },
                    )
                    return r.status_code, r.json()

            with ThreadPoolExecutor(max_workers=4) as pool:
                results = list(pool.map(_call_finish, range(4)))

            assert all(code == 200 for code, _ in results)
            already_closed_flags = [body["already_closed"] for _, body in results]
            assert already_closed_flags.count(False) == 1
            assert already_closed_flags.count(True) == 3

            winner = next(body for _, body in results if body["already_closed"] is False)
            winner_dx = winner["report"]["user_diagnosis"]
            assert winner_dx in {"dengue", "covid_19"}

            # Todos los hilos reciben exactamente el mismo cierre original inmutable.
            assert {body["report"]["finished_at"] for _, body in results} == {
                winner["report"]["finished_at"]
            }
            assert {body["report"]["duration_seconds"] for _, body in results} == {
                winner["report"]["duration_seconds"]
            }
            assert {body["report"]["user_diagnosis"] for _, body in results} == {
                winner_dx
            }
            assert {body["report"]["report_id"] for _, body in results} == {
                winner["report"]["report_id"]
            }

            with SessionLocal() as db:
                report_count = db.scalar(
                    select(func.count(SessionReport.id)).where(
                        SessionReport.session_id == UUID(session_id)
                    )
                )
                assert report_count == 1
    finally:
        _cleanup(created_ids)


def test_race_between_finish_and_actions_has_no_deadlock_and_consistent_counts() -> None:
    """Carrera paralela POST /finish vs POST /actions nunca falla 500 y mantiene actions_count exacto."""
    created_ids: list[str] = []
    try:
        with TestClient(app) as client:
            for _attempt in range(3):
                create_resp = client.post(
                    "/sessions",
                    json={"case_id": "caso_fiebre_01", "difficulty": "normal"},
                )
                assert create_resp.status_code == 201
                session_id = create_resp.json()["id"]
                created_ids.append(session_id)

                client.post(
                    f"/sessions/{session_id}/actions",
                    json={"action_type": "revelar_evidencia", "target_id": "ev_fiebre_alta"},
                )

                def _run_finish() -> tuple[str, int, dict]:
                    with TestClient(app) as worker:
                        r = worker.post(
                            f"/sessions/{session_id}/finish",
                            json={"user_diagnosis": "dengue"},
                        )
                        return ("finish", r.status_code, r.json())

                def _run_action() -> tuple[str, int, dict]:
                    with TestClient(app) as worker:
                        r = worker.post(
                            f"/sessions/{session_id}/actions",
                            json={
                                "action_type": "revelar_evidencia",
                                "target_id": "ev_dolor_retroocular",
                            },
                        )
                        return ("action", r.status_code, r.json())

                with ThreadPoolExecutor(max_workers=2) as pool:
                    fut_finish = pool.submit(_run_finish)
                    fut_action = pool.submit(_run_action)
                    res_finish = fut_finish.result()
                    res_action = fut_action.result()

                assert res_finish[1] == 200
                assert res_action[1] in (200, 409)

                # Tras el cierre, toda acción nueva debe responder 409 sin alterar BD.
                post_close = client.post(
                    f"/sessions/{session_id}/actions",
                    json={"action_type": "revelar_evidencia", "target_id": "ev_anosmia"},
                )
                assert post_close.status_code == 409

                with SessionLocal() as db:
                    db_actions_count = db.scalar(
                        select(func.count(SessionAction.id)).where(
                            SessionAction.session_id == UUID(session_id)
                        )
                    )
                report_resp = client.get(f"/sessions/{session_id}/report")
                assert report_resp.status_code == 200
                assert report_resp.json()["actions_count"] == db_actions_count
                if res_action[1] == 409:
                    assert db_actions_count == 1
                else:
                    assert db_actions_count == 2
    finally:
        _cleanup(created_ids)


def test_session_boundary_validations_422_and_404() -> None:
    """Valida 422 por user_diagnosis o status inválidos y 404 en sesión inexistente."""
    created_ids: list[str] = []
    missing_id = "00000000-0000-0000-0000-000000000000"
    try:
        with TestClient(app) as client:
            open_resp = client.post(
                "/sessions",
                json={"case_id": "caso_fiebre_01", "difficulty": "normal"},
            )
            assert open_resp.status_code == 201
            session_id = open_resp.json()["id"]
            created_ids.append(session_id)

            bad_dx = client.post(
                f"/sessions/{session_id}/finish",
                json={"user_diagnosis": "diagnostico_invalido"},
            )
            assert bad_dx.status_code == 422

            still_open = client.get(f"/sessions/{session_id}")
            assert still_open.status_code == 200
            assert still_open.json()["status"] == "open"

            assert client.get("/sessions", params={"status": "invalido"}).status_code == 422
            assert client.get(f"/sessions/{missing_id}/actions").status_code == 404
            assert (
                client.post(
                    f"/sessions/{missing_id}/finish",
                    json={"user_diagnosis": "dengue"},
                ).status_code
                == 404
            )
            assert client.get(f"/sessions/{missing_id}/report").status_code == 404
    finally:
        _cleanup(created_ids)
