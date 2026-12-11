"""Pruebas deterministas del temporizador persistente de sesión con reloj controlado (#41)."""

from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

from fastapi.testclient import TestClient
from sqlalchemy import select

from app import main
from app.db import SessionLocal
from app.models import Session, SessionReport
from app.services import clock


def _cleanup(session_ids: list[str]) -> None:
    with SessionLocal() as db:
        for sid in session_ids:
            row = db.get(Session, UUID(sid))
            if row is not None:
                db.delete(row)
        db.commit()


def _parse_iso(raw: str) -> datetime:
    return clock.ensure_utc(datetime.fromisoformat(raw))


def test_timer_lifecycle_open_reload_close_and_reload_after_close(monkeypatch) -> None:
    """Abrir inicia en 0, recargar abierto conserva tiempo, cerrar congela y recargar cerrado mantiene fijo."""
    t0 = datetime(2026, 12, 11, 10, 0, 0, tzinfo=timezone.utc)
    now_box = [t0]
    monkeypatch.setattr(clock, "utcnow", lambda: now_box[0])
    created_sessions: list[str] = []

    try:
        with TestClient(main.app) as client:
            create_resp = client.post(
                "/sessions",
                json={"case_id": "caso_fiebre_01", "difficulty": "normal"},
            )
            assert create_resp.status_code == 201, create_resp.text
            opened = create_resp.json()
            sid = opened["id"]
            created_sessions.append(sid)

            assert opened["status"] == "open"
            assert _parse_iso(opened["started_at"]) == t0
            assert opened["finished_at"] is None
            assert opened["duration_seconds"] == 0
            assert _parse_iso(opened["server_now"]) == t0

            # Avance con sesión abierta -> simular recarga F5 (GET /sessions/{id} y GET /sessions)
            now_box[0] = t0 + timedelta(seconds=125)
            reloaded_open = client.get(f"/sessions/{sid}")
            assert reloaded_open.status_code == 200
            open_body = reloaded_open.json()
            assert open_body["status"] == "open"
            assert open_body["finished_at"] is None
            assert open_body["duration_seconds"] == 125
            assert _parse_iso(open_body["server_now"]) == t0 + timedelta(seconds=125)

            history_open = client.get("/sessions", params={"case_id": "caso_fiebre_01"})
            assert history_open.status_code == 200
            hist_item_open = next(i for i in history_open.json()["items"] if i["id"] == sid)
            assert hist_item_open["duration_seconds"] == 125

            # Cierre en t0 + 210s -> congela duration_seconds = 210 en respuesta y PostgreSQL
            expected_finished = t0 + timedelta(seconds=210)
            now_box[0] = expected_finished
            finish_resp = client.post(
                f"/sessions/{sid}/finish",
                json={
                    "user_diagnosis": "dengue",
                    "clinical_notes": "Cierre con temporizador controlado.",
                },
            )
            assert finish_resp.status_code == 200, finish_resp.text
            finish_body = finish_resp.json()
            assert finish_body["already_closed"] is False
            report = finish_body["report"]
            assert _parse_iso(report["started_at"]) == t0
            assert _parse_iso(report["finished_at"]) == expected_finished
            assert report["duration_seconds"] == 210

            with SessionLocal() as db:
                db_sess = db.get(Session, UUID(sid))
                db_rep = db.scalar(
                    select(SessionReport).where(SessionReport.session_id == UUID(sid))
                )
                assert db_sess is not None
                assert db_sess.status == "closed"
                assert clock.ensure_utc(db_sess.started_at) == t0
                assert db_sess.finished_at is not None
                assert clock.ensure_utc(db_sess.finished_at) == expected_finished
                assert db_sess.duration_seconds == 210
                assert db_rep is not None

            # Tiempo sigue avanzando hasta t0 + 900s: todas las lecturas conservan 210s congelados
            now_box[0] = t0 + timedelta(seconds=900)

            reloaded_closed = client.get(f"/sessions/{sid}")
            assert reloaded_closed.status_code == 200
            closed_body = reloaded_closed.json()
            assert closed_body["status"] == "closed"
            assert closed_body["duration_seconds"] == 210
            assert _parse_iso(closed_body["finished_at"]) == expected_finished

            reloaded_report = client.get(f"/sessions/{sid}/report")
            assert reloaded_report.status_code == 200
            assert reloaded_report.json()["duration_seconds"] == 210
            assert _parse_iso(reloaded_report.json()["finished_at"]) == expected_finished

            history_closed = client.get("/sessions", params={"case_id": "caso_fiebre_01"})
            assert history_closed.status_code == 200
            hist_item_closed = next(i for i in history_closed.json()["items"] if i["id"] == sid)
            assert hist_item_closed["duration_seconds"] == 210

            repeat_finish = client.post(
                f"/sessions/{sid}/finish",
                json={"user_diagnosis": "influenza"},
            )
            assert repeat_finish.status_code == 200
            assert repeat_finish.json()["already_closed"] is True
            assert repeat_finish.json()["report"]["duration_seconds"] == 210
            assert _parse_iso(repeat_finish.json()["report"]["finished_at"]) == expected_finished
    finally:
        _cleanup(created_sessions)


def test_two_sessions_same_case_keep_independent_timers(monkeypatch) -> None:
    """Dos sesiones del mismo caso mantienen relojes, recargas y congelamientos independientes."""
    t0 = datetime(2026, 12, 11, 11, 0, 0, tzinfo=timezone.utc)
    now_box = [t0]
    monkeypatch.setattr(clock, "utcnow", lambda: now_box[0])
    created_sessions: list[str] = []

    try:
        with TestClient(main.app) as client:
            resp_a = client.post(
                "/sessions",
                json={"case_id": "caso_fiebre_01", "difficulty": "normal"},
            )
            assert resp_a.status_code == 201
            sid_a = resp_a.json()["id"]
            created_sessions.append(sid_a)

            now_box[0] = t0 + timedelta(seconds=45)
            resp_b = client.post(
                "/sessions",
                json={"case_id": "caso_fiebre_01", "difficulty": "normal"},
            )
            assert resp_b.status_code == 201
            sid_b = resp_b.json()["id"]
            created_sessions.append(sid_b)

            # En t0 + 100s: A lleva 100s y B lleva 55s
            now_box[0] = t0 + timedelta(seconds=100)
            assert client.get(f"/sessions/{sid_a}").json()["duration_seconds"] == 100
            assert client.get(f"/sessions/{sid_b}").json()["duration_seconds"] == 55

            # Cierra A en t0 + 120s -> A queda congelada en 120s
            now_box[0] = t0 + timedelta(seconds=120)
            fin_a = client.post(
                f"/sessions/{sid_a}/finish",
                json={"user_diagnosis": "dengue"},
            )
            assert fin_a.status_code == 200
            assert fin_a.json()["report"]["duration_seconds"] == 120

            # En t0 + 200s: A sigue en 120s congelado, B (abierta) avanza a 155s
            now_box[0] = t0 + timedelta(seconds=200)
            assert client.get(f"/sessions/{sid_a}").json()["duration_seconds"] == 120
            assert client.get(f"/sessions/{sid_b}").json()["duration_seconds"] == 155

            # Cierra B en t0 + 205s -> B congela en 160s; A intacta en 120s
            now_box[0] = t0 + timedelta(seconds=205)
            fin_b = client.post(
                f"/sessions/{sid_b}/finish",
                json={"user_diagnosis": "dengue"},
            )
            assert fin_b.status_code == 200
            assert fin_b.json()["report"]["duration_seconds"] == 160
            assert client.get(f"/sessions/{sid_a}/report").json()["duration_seconds"] == 120
    finally:
        _cleanup(created_sessions)


def test_timer_clamps_negative_skew_and_handles_missing_session(monkeypatch) -> None:
    """Desfases negativos se acotan a 0, soporta naive UTC y sesión inexistente responde 404."""
    t0 = datetime(2026, 12, 11, 12, 0, 0, tzinfo=timezone.utc)
    now_box = [t0]
    monkeypatch.setattr(clock, "utcnow", lambda: now_box[0])
    created_sessions: list[str] = []

    assert clock.compute_duration_seconds(t0, None, now=t0 - timedelta(seconds=30)) == 0
    assert (
        clock.compute_duration_seconds(
            t0.replace(tzinfo=None),
            (t0 + timedelta(seconds=42)).replace(tzinfo=None),
        )
        == 42
    )

    try:
        with TestClient(main.app) as client:
            created = client.post(
                "/sessions",
                json={"case_id": "caso_fiebre_01", "difficulty": "facil"},
            ).json()
            sid = created["id"]
            created_sessions.append(sid)

            # Simular retroceso de reloj del sistema anterior a started_at
            now_box[0] = t0 - timedelta(seconds=15)
            detail = client.get(f"/sessions/{sid}")
            assert detail.status_code == 200
            assert detail.json()["duration_seconds"] == 0

            missing = client.get(f"/sessions/{uuid4()}")
            assert missing.status_code == 404
    finally:
        _cleanup(created_sessions)
