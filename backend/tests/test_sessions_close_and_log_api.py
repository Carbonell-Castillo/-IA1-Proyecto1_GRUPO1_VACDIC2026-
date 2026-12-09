"""Pruebas de bitácora, cierre atómico e informe inmutable para sesiones (#14)."""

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


def _cleanup(session_ids: list[str]) -> None:
    with SessionLocal() as db:
        for sid in session_ids:
            row = db.get(Session, UUID(sid))
            if row is not None:
                db.delete(row)
        db.commit()


def test_session_actions_log_and_history_without_leaks() -> None:
    """GET /sessions/{id}/actions y GET /sessions devuelven bitácora exacta sin filtrar ocultos."""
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

            # Cero fuga de elementos no revelados mientras la sesión sigue abierta.
            raw_actions = actions_resp.text.lower()
            assert "ev_ns1_dengue" not in raw_actions
            assert "ant_viaje_zona_endemica" not in raw_actions

            # GET /sessions/{id}/report sobre sesión abierta -> 409 Conflict.
            open_report_resp = client.get(f"/sessions/{session_id}/report")
            assert open_report_resp.status_code == 409

            # GET /sessions con filtros válidos e inválidos.
            list_resp = client.get("/sessions", params={"status": "open", "case_id": "caso_fiebre_01"})
            assert list_resp.status_code == 200
            matching = [row for row in list_resp.json()["items"] if row["id"] == session_id]
            assert len(matching) == 1
            assert matching[0]["actions_count"] == 3
            assert matching[0]["has_report"] is False
            assert matching[0]["user_diagnosis"] is None
            assert matching[0]["engine_diagnosis"] is None
            assert matching[0]["outcome"] is None

            invalid_status_resp = client.get("/sessions", params={"status": "otro"})
            assert invalid_status_resp.status_code == 422

            missing_actions = client.get("/sessions/00000000-0000-0000-0000-000000000000/actions")
            assert missing_actions.status_code == 404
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

            # Diagnóstico inválido debe devolver 422 sin cerrar la sesión.
            invalid_finish = client.post(
                f"/sessions/{session_id}/finish",
                json={"user_diagnosis": "enfermedad_inexistente"},
            )
            assert invalid_finish.status_code == 422

            still_open = client.get(f"/sessions/{session_id}")
            assert still_open.status_code == 200
            assert still_open.json()["status"] == "open"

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
            assert (
                report["clinical_notes"]
                == "Cuadro febril con NS1 positivo, viaje reciente y signo de alarma abdominal."
            )
            assert "r_comp_dengue_ns1" in report["activated_rules"]
            assert len(report["bitacora"]) == 6
            assert [b["sequence_order"] for b in report["bitacora"]] == [1, 2, 3, 4, 5, 6]

            # GET /sessions/{id} debe reflejar estado cerrado y resumen_cierre.
            closed_detail_resp = client.get(f"/sessions/{session_id}")
            assert closed_detail_resp.status_code == 200
            closed_detail = closed_detail_resp.json()
            assert closed_detail["status"] == "closed"
            assert closed_detail["has_report"] is True
            assert closed_detail["actions_count"] == 6
            assert closed_detail["finished_at"] is not None
            assert closed_detail["duration_seconds"] == report["duration_seconds"]
            assert closed_detail["resumen_cierre"]["outcome"] == "acierto"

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
                report_resp = client.get(f"/sessions/{session_id}/report")
                assert report_resp.status_code == 200
                persisted_report = report_resp.json()
                assert persisted_report["case_title"] == original_title
                assert persisted_report["finished_at"] == report["finished_at"]
                assert persisted_report["actions_count"] == 6
                assert persisted_report["outcome"] == "acierto"
            finally:
                with SessionLocal() as db:
                    case_row = db.get(Case, "caso_fiebre_01")
                    if case_row is not None:
                        case_row.titulo = original_title
                        db.commit()

            # GET /sessions listado incluye la sesión cerrada con resumen.
            hist_resp = client.get("/sessions", params={"status": "closed"})
            assert hist_resp.status_code == 200
            hist_row = next(r for r in hist_resp.json()["items"] if r["id"] == session_id)
            assert hist_row["has_report"] is True
            assert hist_row["actions_count"] == 6
            assert hist_row["user_diagnosis"] == "dengue"
            assert hist_row["engine_diagnosis"] == "dengue"
            assert hist_row["outcome"] == "acierto"
    finally:
        _cleanup(created_ids)


def test_concurrent_finish_requests_are_idempotent_without_duplicating_reports() -> None:
    """Múltiples POST /finish concurrentes cierran exactamente una vez y conservan finished_at."""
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

            def _call_finish(idx: int) -> tuple[int, dict]:
                with TestClient(app) as worker_client:
                    r = worker_client.post(
                        f"/sessions/{session_id}/finish",
                        json={
                            "user_diagnosis": "influenza",
                            "clinical_notes": f"Intento {idx}",
                            "idempotency_key": f"retry-{idx}",
                        },
                    )
                    return r.status_code, r.json()

            with ThreadPoolExecutor(max_workers=5) as pool:
                results = list(pool.map(_call_finish, range(5)))

            assert all(code == 200 for code, _ in results)
            already_closed_flags = [body["already_closed"] for _, body in results]
            assert already_closed_flags.count(False) == 1
            assert already_closed_flags.count(True) == 4

            finished_timestamps = {body["report"]["finished_at"] for _, body in results}
            report_ids = {body["report"]["report_id"] for _, body in results}
            outcomes = {body["report"]["outcome"] for _, body in results}
            assert len(finished_timestamps) == 1
            assert len(report_ids) == 1
            assert outcomes == {"desacierto"}

            # Reintento secuencial posterior -> already_closed: True
            followup = client.post(
                f"/sessions/{session_id}/finish",
                json={"user_diagnosis": "dengue"},
            )
            assert followup.status_code == 200
            assert followup.json()["already_closed"] is True
            # El informe permanece con lo guardado en el cierre original.
            assert followup.json()["report"]["user_diagnosis"] == "influenza"

            with SessionLocal() as db:
                report_count = db.scalar(
                    select(func.count(SessionReport.id)).where(
                        SessionReport.session_id == UUID(session_id)
                    )
                )
                assert report_count == 1
    finally:
        _cleanup(created_ids)
