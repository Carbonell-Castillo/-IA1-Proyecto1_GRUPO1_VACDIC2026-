"""Pruebas exhaustivas de API, PySwip, concurrencia, borde y anti-fuga para sesiones (#13)."""

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from uuid import UUID

from fastapi.testclient import TestClient
from sqlalchemy import select

from app.db import SessionLocal
from app.main import app
from app.models import Case, Evidence, Patient, Session, SessionAction
from app.services.prolog_engine import RevealedEvidence, prolog_engine


def _cleanup(session_ids: list[str], extra_case_ids: list[str] | None = None) -> None:
    with SessionLocal() as db:
        for sid in session_ids:
            row = db.get(Session, UUID(sid))
            if row is not None:
                db.delete(row)
        for cid in extra_case_ids or ():
            c = db.get(Case, cid)
            if c is not None:
                db.delete(c)
        db.commit()


def test_open_session_initial_state_without_hidden_leaks_and_cases_integration() -> None:
    """POST /sessions y GET /sessions/{id} no filtran datos ocultos y actualizan GET /cases."""
    created_ids: list[str] = []
    try:
        with TestClient(app) as client:
            resp = client.post(
                "/sessions",
                json={"case_id": "caso_fiebre_01", "difficulty": "facil"},
            )
            assert resp.status_code == 201
            data = resp.json()
            session_id = data["id"]
            created_ids.append(session_id)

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
                    for forbidden_key in (
                        "resultado",
                        "valor_medido",
                        "unidad",
                        "es_alarma",
                        "valor",
                        "descripcion",
                    ):
                        assert forbidden_key not in item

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
                for forbidden_key in (
                    "texto",
                    "valor_declarado",
                    "momento_temporal",
                    "ref_concepto",
                ):
                    assert forbidden_key not in st_item

            for cand in data["evaluacion_prolog"]:
                assert cand["estado"] == "evidencia_insuficiente"
                assert cand["criterios_cumplidos"] == []
                assert cand["reglas_activadas"] == []

            raw_post = resp.text.lower()
            get_resp = client.get(f"/sessions/{session_id}")
            assert get_resp.status_code == 200
            raw_get = get_resp.text.lower()

            for raw_text in (raw_post, raw_get):
                for secret_snippet in (
                    "39.2",
                    "92000",
                    "leucopenia",
                    "signo de alarma",
                    '"es_alarma":true',
                    "el paciente niega haber salido",
                    "un acompañante familiar relata",
                    "estancia reciente hace 6 días",
                ):
                    assert secret_snippet not in raw_text

            cases_resp = client.get("/cases")
            assert cases_resp.status_code == 200
            fever = next(
                (i for i in cases_resp.json()["items"] if i["id"] == "caso_fiebre_01"),
                None,
            )
            assert fever is not None
            assert fever["estado"] == "en_progreso"
            assert fever["active_session_id"] == session_id
    finally:
        _cleanup(created_ids)


def test_progressive_reveal_updates_prolog_compatible_and_descartada() -> None:
    """SWI-Prolog transiciona paso a paso en caso_fiebre_01 según lo revelado hasta ese instante."""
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

            # Paso 1: un solo signo positivo aún deja evidencia_insuficiente
            step1 = client.post(
                f"/sessions/{session_id}/actions",
                json={"action_type": "revelar_evidencia", "target_id": "ev_fiebre_alta"},
            )
            assert step1.status_code == 200
            eval_1 = {c["id"]: c for c in step1.json()["session"]["evaluacion_prolog"]}
            assert eval_1["dengue"]["estado"] == "evidencia_insuficiente"
            assert "ev_fiebre_alta" in eval_1["dengue"]["criterios_cumplidos"]
            assert eval_1["dengue"]["criterios_faltantes"] == ["ev_ns1_dengue"]

            reveal_rest = [
                ("revelar_evidencia", "ev_dolor_retroocular"),
                ("revelar_evidencia", "ev_mialgias_artralgias"),
                ("revelar_antecedente", "ant_viaje_zona_endemica"),
                ("revelar_evidencia", "ev_prueba_rapida_influenza"),
                ("revelar_evidencia", "ev_dolor_abdominal_intenso"),
                ("revelar_declaracion", "dec_niega_viaje"),
            ]
            last_payload = None
            for idx, (action_type, target_id) in enumerate(reveal_rest, start=2):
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
            assert "r_comp_dengue_clinica" in eval_map["dengue"]["explicacion"]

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
            assert len(last_payload["bitacora"]) == 1 + len(reveal_rest)
            assert [b["sequence_order"] for b in last_payload["bitacora"]] == list(
                range(1, 2 + len(reveal_rest))
            )
    finally:
        _cleanup(created_ids)


def test_two_sessions_isolation_and_real_concurrency() -> None:
    """Sesiones simultáneas y consultas concurrentes en ThreadPoolExecutor no se contaminan."""
    created_ids: list[str] = []
    try:
        with TestClient(app) as client:
            ses_a = client.post(
                "/sessions",
                json={"case_id": "caso_fiebre_01", "difficulty": "facil"},
            ).json()["id"]
            created_ids.append(ses_a)

            ses_b = client.post(
                "/sessions",
                json={"case_id": "caso_fiebre_01", "difficulty": "dificil"},
            ).json()["id"]
            created_ids.append(ses_b)

            for action_type, target_id in (
                ("revelar_evidencia", "ev_fiebre_alta"),
                ("revelar_evidencia", "ev_dolor_retroocular"),
                ("revelar_evidencia", "ev_mialgias_artralgias"),
                ("revelar_antecedente", "ant_viaje_zona_endemica"),
                ("revelar_evidencia", "ev_prueba_rapida_covid"),
            ):
                r = client.post(
                    f"/sessions/{ses_b}/actions",
                    json={"action_type": action_type, "target_id": target_id},
                )
                assert r.status_code == 200

            def run_prolog_worker(idx: int) -> tuple[int, str, str]:
                if idx % 2 == 0:
                    rows = prolog_engine.evaluar_sesion_candidatas(
                        case_id="caso_fiebre_01",
                        session_id=ses_a,
                        candidate_ids=["dengue", "covid_19"],
                        evidencias_reveladas=[],
                        antecedentes_revelados=[],
                    )
                else:
                    rows = prolog_engine.evaluar_sesion_candidatas(
                        case_id="caso_fiebre_01",
                        session_id=ses_b,
                        candidate_ids=["dengue", "covid_19"],
                        evidencias_reveladas=[
                            RevealedEvidence("ev_fiebre_alta", "positivo"),
                            RevealedEvidence("ev_dolor_retroocular", "positivo"),
                            RevealedEvidence("ev_mialgias_artralgias", "positivo"),
                            RevealedEvidence("ev_prueba_rapida_covid", "negativo"),
                        ],
                        antecedentes_revelados=[("ant_viaje_zona_endemica", "positivo")],
                    )
                by_id = {r["candidata_id"]: r["estado"] for r in rows}
                return idx, by_id["dengue"], by_id["covid_19"]

            with ThreadPoolExecutor(max_workers=8) as pool:
                concurrent_results = list(pool.map(run_prolog_worker, range(16)))

            for idx, dengue_state, covid_state in concurrent_results:
                if idx % 2 == 0:
                    assert dengue_state == "evidencia_insuficiente"
                    assert covid_state == "evidencia_insuficiente"
                else:
                    assert dengue_state == "compatible"
                    assert covid_state == "descartada"

            ses_a_state = client.get(f"/sessions/{ses_a}").json()
            ses_b_state = client.get(f"/sessions/{ses_b}").json()

            assert ses_a_state["bitacora"] == []
            assert all(
                c["estado"] == "evidencia_insuficiente"
                for c in ses_a_state["evaluacion_prolog"]
            )
            ses_b_eval = {c["id"]: c for c in ses_b_state["evaluacion_prolog"]}
            assert ses_b_eval["dengue"]["estado"] == "compatible"
            assert ses_b_eval["covid_19"]["estado"] == "descartada"
    finally:
        _cleanup(created_ids)


def test_session_idempotency_validations_cross_case_and_closed_conflict() -> None:
    """Valida 404/422/409, caso inactivo, target de otro caso e idempotencia en PostgreSQL."""
    created_ids: list[str] = []
    extra_cases = ["caso_inactivo_test_13", "caso_otro_test_13"]
    try:
        with SessionLocal() as db:
            inactive_case = Case(
                id="caso_inactivo_test_13",
                titulo="Caso inactivo de prueba",
                motivo_consulta="Motivo de prueba",
                dificultad_sugerida="facil",
                activo=False,
            )
            other_case = Case(
                id="caso_otro_test_13",
                titulo="Otro caso activo",
                motivo_consulta="Motivo otro caso",
                dificultad_sugerida="normal",
                activo=True,
            )
            db.add_all([inactive_case, other_case])
            db.flush()
            db.add(
                Patient(
                    case_id="caso_otro_test_13",
                    edad_anios=30,
                    peso_kg=70,
                    sexo="femenino",
                    embarazo="negativo",
                )
            )
            db.add(
                Evidence(
                    case_id="caso_otro_test_13",
                    id="ev_exclusiva_otro_caso",
                    tipo="signo",
                    descripcion="Evidencia ajena",
                    resultado="positivo",
                    orden_temporal=1,
                    visible_inicio=False,
                    es_alarma=False,
                )
            )
            db.commit()

        with TestClient(app) as client:
            assert (
                client.post(
                    "/sessions",
                    json={"case_id": "caso_inexistente", "difficulty": "normal"},
                ).status_code
                == 404
            )
            assert (
                client.post(
                    "/sessions",
                    json={"case_id": "caso_inactivo_test_13", "difficulty": "normal"},
                ).status_code
                == 404
            )
            assert (
                client.post(
                    "/sessions",
                    json={"case_id": "caso_fiebre_01", "difficulty": "experto"},
                ).status_code
                == 422
            )

            missing_id = "00000000-0000-0000-0000-000000000099"
            assert client.get(f"/sessions/{missing_id}").status_code == 404
            assert (
                client.post(
                    f"/sessions/{missing_id}/actions",
                    json={
                        "action_type": "revelar_evidencia",
                        "target_id": "ev_fiebre_alta",
                    },
                ).status_code
                == 404
            )

            session_id = client.post(
                "/sessions",
                json={"case_id": "caso_fiebre_01", "difficulty": "dificil"},
            ).json()["id"]
            created_ids.append(session_id)

            assert (
                client.post(
                    f"/sessions/{session_id}/actions",
                    json={
                        "action_type": "accion_invalida",
                        "target_id": "ev_fiebre_alta",
                    },
                ).status_code
                == 422
            )
            assert (
                client.post(
                    f"/sessions/{session_id}/actions",
                    json={
                        "action_type": "revelar_evidencia",
                        "target_id": "ev_no_existe",
                    },
                ).status_code
                == 404
            )
            assert (
                client.post(
                    f"/sessions/{session_id}/actions",
                    json={
                        "action_type": "revelar_evidencia",
                        "target_id": "ev_exclusiva_otro_caso",
                    },
                ).status_code
                == 404
            )

            first = client.post(
                f"/sessions/{session_id}/actions",
                json={
                    "action_type": "revelar_evidencia",
                    "target_id": "ev_fiebre_alta",
                    "idempotency_key": "k1",
                },
            )
            assert first.status_code == 200
            assert first.json()["already_revealed"] is False
            assert first.json()["action"]["sequence_order"] == 1

            retry_same_key = client.post(
                f"/sessions/{session_id}/actions",
                json={
                    "action_type": "revelar_evidencia",
                    "target_id": "ev_fiebre_alta",
                    "idempotency_key": "k1",
                },
            )
            assert retry_same_key.status_code == 200
            assert retry_same_key.json()["already_revealed"] is True

            retry_no_key = client.post(
                f"/sessions/{session_id}/actions",
                json={
                    "action_type": "revelar_evidencia",
                    "target_id": "ev_fiebre_alta",
                },
            )
            assert retry_no_key.status_code == 200
            assert retry_no_key.json()["already_revealed"] is True

            second = client.post(
                f"/sessions/{session_id}/actions",
                json={
                    "action_type": "revelar_evidencia",
                    "target_id": "ev_dolor_retroocular",
                },
            )
            assert second.status_code == 200
            assert second.json()["already_revealed"] is False
            assert second.json()["action"]["sequence_order"] == 2
            assert [
                b["sequence_order"] for b in second.json()["session"]["bitacora"]
            ] == [1, 2]

            with SessionLocal() as db:
                db_rows = list(
                    db.scalars(
                        select(SessionAction).where(
                            SessionAction.session_id == UUID(session_id)
                        )
                    ).all()
                )
                assert len(db_rows) == 2

                row = db.get(Session, UUID(session_id))
                assert row is not None
                row.status = "closed"
                row.finished_at = datetime.now(timezone.utc)
                db.commit()

            assert (
                client.post(
                    f"/sessions/{session_id}/actions",
                    json={
                        "action_type": "revelar_evidencia",
                        "target_id": "ev_mialgias_artralgias",
                    },
                ).status_code
                == 409
            )
    finally:
        _cleanup(created_ids, extra_cases)
