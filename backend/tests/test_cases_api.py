"""Pruebas de API para GET /cases, filtros, derivación de estado y anti-fuga (I01)."""

from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from app.db import SessionLocal
from app.main import app
from app.models import Case, Session


def test_list_cases_returns_seeded_fever_case_without_leaks() -> None:
    """GET /cases devuelve caso_fiebre_01 en sin_iniciar y cero datos ocultos."""
    with TestClient(app) as client:
        response = client.get("/cases")

    assert response.status_code == 200
    payload = response.json()
    assert payload["total"] >= 1

    fever = next(
        (item for item in payload["items"] if item["id"] == "caso_fiebre_01"),
        None,
    )
    assert fever is not None
    assert fever["activo"] is True
    assert fever["estado"] == "sin_iniciar"
    assert fever["active_session_id"] is None
    assert fever["last_closed_session_id"] is None
    assert set(fever.keys()) == {
        "id",
        "titulo",
        "motivo_consulta",
        "dificultad_sugerida",
        "activo",
        "estado",
        "active_session_id",
        "last_closed_session_id",
    }

    raw_body = response.text.lower()
    forbidden_tokens = (
        "ev_dolor_abdominal_intenso",
        "ev_fiebre_alta",
        "dengue",
        "influenza",
        "covid_19",
        "faringitis_bacteriana",
        "evidences",
        "candidates",
        "statements",
        "risk_factors",
        "es_alarma",
    )
    for token in forbidden_tokens:
        assert token not in raw_body, f"Fuga detectada en GET /cases: {token}"


def test_list_cases_valid_and_invalid_filters() -> None:
    """Valida filtros por dificultad y estado, devolviendo 422 ante valores inválidos."""
    with TestClient(app) as client:
        r_facil = client.get("/cases", params={"dificultad": "facil"})
        assert r_facil.status_code == 200
        assert any(
            item["id"] == "caso_fiebre_01" for item in r_facil.json()["items"]
        )

        r_dificil = client.get("/cases", params={"dificultad": "dificil"})
        assert r_dificil.status_code == 200
        assert all(
            item["id"] != "caso_fiebre_01" for item in r_dificil.json()["items"]
        )

        r_sin = client.get("/cases", params={"estado": "sin_iniciar"})
        assert r_sin.status_code == 200
        assert any(
            item["id"] == "caso_fiebre_01" for item in r_sin.json()["items"]
        )

        r_prog = client.get("/cases", params={"estado": "en_progreso"})
        assert r_prog.status_code == 200
        assert all(
            item["id"] != "caso_fiebre_01" for item in r_prog.json()["items"]
        )

        assert (
            client.get("/cases", params={"dificultad": "invalida"}).status_code
            == 422
        )
        assert (
            client.get("/cases", params={"dificultad": "basico"}).status_code
            == 422
        )
        assert (
            client.get("/cases", params={"estado": "cerrado"}).status_code == 422
        )


def test_list_cases_excludes_inactive_and_derives_session_states() -> None:
    """Excluye inactivos y deriva sin_iniciar/en_progreso/resuelto según sessions."""
    inactive_id = "test_case_inactive_12"
    open_only_id = "test_case_open_only_12"
    closed_only_id = "test_case_closed_only_12"
    mixed_id = "test_case_mixed_12"

    now = datetime.now(timezone.utc)
    db = SessionLocal()
    try:
        db.add_all(
            [
                Case(
                    id=inactive_id,
                    titulo="Caso inactivo",
                    motivo_consulta="Oculto",
                    dificultad_sugerida="normal",
                    activo=False,
                ),
                Case(
                    id=open_only_id,
                    titulo="Caso con sesión abierta",
                    motivo_consulta="Motivo abierto",
                    dificultad_sugerida="normal",
                    activo=True,
                ),
                Case(
                    id=closed_only_id,
                    titulo="Caso con sesión cerrada",
                    motivo_consulta="Motivo cerrado",
                    dificultad_sugerida="dificil",
                    activo=True,
                ),
                Case(
                    id=mixed_id,
                    titulo="Caso mixto cerrada + abierta",
                    motivo_consulta="Motivo mixto",
                    dificultad_sugerida="normal",
                    activo=True,
                ),
            ]
        )
        db.flush()

        s_open = Session(
            case_id=open_only_id,
            difficulty="normal",
            hints_limit=3,
            status="open",
            started_at=now,
        )
        s_closed = Session(
            case_id=closed_only_id,
            difficulty="dificil",
            hints_limit=1,
            status="closed",
            started_at=now - timedelta(minutes=20),
            finished_at=now - timedelta(minutes=10),
            duration_seconds=600,
        )
        s_mixed_closed = Session(
            case_id=mixed_id,
            difficulty="normal",
            hints_limit=3,
            status="closed",
            started_at=now - timedelta(minutes=30),
            finished_at=now - timedelta(minutes=25),
            duration_seconds=300,
        )
        s_mixed_open = Session(
            case_id=mixed_id,
            difficulty="normal",
            hints_limit=3,
            status="open",
            started_at=now - timedelta(minutes=5),
        )
        db.add_all([s_open, s_closed, s_mixed_closed, s_mixed_open])
        db.commit()

        open_id_str = str(s_open.id)
        closed_id_str = str(s_closed.id)
        mixed_closed_str = str(s_mixed_closed.id)
        mixed_open_str = str(s_mixed_open.id)
    finally:
        db.close()

    try:
        with TestClient(app) as client:
            resp = client.get("/cases")
        assert resp.status_code == 200
        by_id = {item["id"]: item for item in resp.json()["items"]}

        assert inactive_id not in by_id

        assert by_id[open_only_id]["estado"] == "en_progreso"
        assert by_id[open_only_id]["active_session_id"] == open_id_str
        assert by_id[open_only_id]["last_closed_session_id"] is None

        assert by_id[closed_only_id]["estado"] == "resuelto"
        assert by_id[closed_only_id]["active_session_id"] is None
        assert by_id[closed_only_id]["last_closed_session_id"] == closed_id_str

        assert by_id[mixed_id]["estado"] == "en_progreso"
        assert by_id[mixed_id]["active_session_id"] == mixed_open_str
        assert by_id[mixed_id]["last_closed_session_id"] == mixed_closed_str
    finally:
        cleanup_db = SessionLocal()
        try:
            test_ids = [inactive_id, open_only_id, closed_only_id, mixed_id]
            cleanup_db.query(Session).filter(Session.case_id.in_(test_ids)).delete(
                synchronize_session=False
            )
            cleanup_db.query(Case).filter(Case.id.in_(test_ids)).delete(
                synchronize_session=False
            )
            cleanup_db.commit()
        finally:
            cleanup_db.close()
