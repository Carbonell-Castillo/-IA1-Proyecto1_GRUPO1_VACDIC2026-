"""Pruebas de API para alta, listado y edición transaccional de casos y pacientes (#26)."""

from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy
import json
from pathlib import Path
from secrets import token_urlsafe
from uuid import UUID

from fastapi.testclient import TestClient

from app import main
from app.config import settings
from app.db import SessionLocal
from app.models import Case, Evidence, Patient, Session as SessionModel
from app.services import case_admin
from app.services.case_loader import load_case_file
from app.services.prolog_engine import prolog_engine

FEVER_JSON_PATH = Path(settings.seed_data_dir) / "caso_fiebre_01.json"

ADMIN_TEST_TOKEN = token_urlsafe(32)


def _auth_headers(token: str = ADMIN_TEST_TOKEN) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _cleanup(case_ids: list[str], session_ids: list[str] | None = None) -> None:
    with SessionLocal() as db:
        for sid in session_ids or ():
            sess = db.get(SessionModel, UUID(sid))
            if sess is not None:
                db.delete(sess)
        db.flush()
        for cid in case_ids:
            case_obj = db.get(Case, cid)
            if case_obj is not None:
                db.delete(case_obj)
        db.commit()
        prolog_engine.sync_facts_from_db(db)


def _sample_case_payload(case_id: str = "caso_admin_prueba_01") -> dict:
    return {
        "case": {
            "id": case_id,
            "titulo": "Cuadro febril vespertino de prueba administrativa",
            "motivo_consulta": "Paciente ficticio de 31 años con fiebre intermitente y cefalea frontal de 2 días.",
            "dificultad_sugerida": "intermedio",
            "activo": True,
        },
        "patient": {
            "edad_anios": 31,
            "peso_kg": 68.5,
            "sexo": "femenino",
            "embarazo": "negativo",
            "alergias": [{"id": "penicilina", "tipo": "principio_activo", "estado": "negativo"}],
            "enfermedades_cronicas": [{"id": "hipertension_arterial", "estado": "negativo"}],
            "medicamentos_actuales": [{"id": "acetaminofen", "estado": "positivo"}],
        },
        "candidates": [
            {
                "id": "enf_admin_a",
                "nombre": "Síndrome viral agudo de prueba",
                "complicaciones_asociadas": ["deshidratacion_leve"],
            },
            {
                "id": "enf_admin_b",
                "nombre": "Cuadro diferencial secundario",
                "complicaciones_asociadas": [],
            },
        ],
        "evidences": [
            {
                "id": "ev_admin_cefalea",
                "tipo": "sintoma",
                "descripcion": "Cefalea frontal moderada de inicio en día 1.",
                "resultado": "positivo",
                "valor_medido": None,
                "unidad": "no_aplica",
                "dia_inicio": 1,
                "orden_temporal": 1,
                "visible_inicio": False,
                "es_alarma": False,
            },
            {
                "id": "ev_admin_febricula",
                "tipo": "signo",
                "descripcion": "Temperatura axilar cuantificada en 38.4 °C.",
                "resultado": "positivo",
                "valor_medido": "38.4",
                "unidad": "C",
                "dia_inicio": 1,
                "orden_temporal": 2,
                "visible_inicio": False,
                "es_alarma": False,
            },
            {
                "id": "ev_admin_pcr_basal",
                "tipo": "prueba",
                "descripcion": "Proteína C reactiva basal en rango límite.",
                "resultado": "inconcluso",
                "valor_medido": "12",
                "unidad": "mg/L",
                "dia_inicio": 2,
                "orden_temporal": 3,
                "visible_inicio": False,
                "es_alarma": False,
            },
        ],
        "risk_factors": [
            {
                "id": "ant_admin_contacto",
                "categoria": "epidemiologico",
                "descripcion": "Contacto cercano con compañero con cuadro viral leve.",
                "valor": "positivo",
                "visible_inicio": False,
            }
        ],
        "statements": [
            {
                "id": "dec_admin_niega_fiebre",
                "fuente": "paciente",
                "texto": "Asegura no haber sentido temperatura elevada antes de hoy.",
                "momento_temporal": "dia_1",
                "ref_concepto": "fiebre_moderada",
                "valor_declarado": "negativo",
                "visible_inicio": False,
            }
        ],
    }


def test_admin_cases_requires_valid_bearer_token(monkeypatch) -> None:
    """Todos los endpoints /admin/cases* rechazan peticiones sin credencial o mal configuradas."""
    monkeypatch.setattr(settings, "admin_api_token", ADMIN_TEST_TOKEN)
    payload = _sample_case_payload("caso_admin_unauth_01")

    with TestClient(main.app) as client:
        assert client.get("/admin/cases").status_code == 401
        assert client.get("/admin/cases/caso_fiebre_01").status_code == 401
        assert client.post("/admin/cases", json=payload).status_code == 401
        assert client.put("/admin/cases/caso_fiebre_01", json=payload).status_code == 401

        bad_headers = _auth_headers("token_invalido")
        assert client.get("/admin/cases", headers=bad_headers).status_code == 401
        assert client.post("/admin/cases", headers=bad_headers, json=payload).status_code == 401

    monkeypatch.setattr(settings, "admin_api_token", "")
    with TestClient(main.app) as client:
        assert client.get("/admin/cases", headers=_auth_headers()).status_code == 503


def test_admin_cases_list_and_detail_of_seeded_cases(monkeypatch) -> None:
    """Lista los 3 casos sembrados y devuelve el detalle editable completo o 404."""
    monkeypatch.setattr(settings, "admin_api_token", ADMIN_TEST_TOKEN)

    with TestClient(main.app) as client:
        list_resp = client.get("/admin/cases", headers=_auth_headers())
        assert list_resp.status_code == 200
        body = list_resp.json()
        by_id = {item["id"]: item for item in body["items"]}
        assert {"caso_fiebre_01", "caso_respiratorio_01", "caso_digestivo_01"}.issubset(
            by_id.keys()
        )
        assert by_id["caso_fiebre_01"]["counts"]["candidates"] == 4
        assert by_id["caso_fiebre_01"]["patient"]["sexo"] == "masculino"

        detail_resp = client.get(
            "/admin/cases/caso_fiebre_01", headers=_auth_headers()
        )
        assert detail_resp.status_code == 200
        detail = detail_resp.json()
        assert detail["case"]["id"] == "caso_fiebre_01"
        assert detail["patient"]["case_id"] == "caso_fiebre_01"
        assert len(detail["candidates"]) == 4
        assert len(detail["evidences"]) == 15
        assert len(detail["risk_factors"]) == 6
        assert len(detail["statements"]) == 6

        missing_resp = client.get(
            "/admin/cases/caso_inexistente_xyz", headers=_auth_headers()
        )
        assert missing_resp.status_code == 404


def test_admin_create_and_edit_case_preserves_ids_and_opens_session(monkeypatch) -> None:
    """POST /admin/cases y PUT /admin/cases/{id} persisten cambios, conservan IDs e integran con /cases y /sessions."""
    monkeypatch.setattr(settings, "admin_api_token", ADMIN_TEST_TOKEN)
    case_id = "caso_admin_prueba_01"
    created_sessions: list[str] = []

    try:
        with TestClient(main.app) as client:
            payload = _sample_case_payload(case_id)
            create_resp = client.post(
                "/admin/cases", headers=_auth_headers(), json=payload
            )
            assert create_resp.status_code == 201, create_resp.text
            created = create_resp.json()
            patient_uuid = created["patient"]["id"]
            assert created["case"]["id"] == case_id
            assert len(created["evidences"]) == 3

            public_cases = client.get("/cases")
            assert public_cases.status_code == 200
            assert case_id in {item["id"] for item in public_cases.json()["items"]}

            # Verificar que se puede abrir sesión sobre el caso recién creado sin error 500.
            session_resp = client.post(
                "/sessions",
                json={"case_id": case_id, "difficulty": "normal"},
            )
            assert session_resp.status_code == 201, session_resp.text
            created_sessions.append(session_resp.json()["id"])

            # Editar preservando case.id, patient.id e IDs existentes y agregando un signo nuevo.
            edit_payload = deepcopy(created)
            edit_payload["case"]["titulo"] = "Cuadro febril actualizado desde administración"
            edit_payload["case"]["dificultad_sugerida"] = "dificil"
            edit_payload["patient"]["edad_anios"] = 32
            edit_payload["patient"]["peso_kg"] = 70.0
            edit_payload["candidates"][0]["nombre"] = "Síndrome viral agudo actualizado"
            edit_payload["evidences"][0]["descripcion"] = "Cefalea frontal persistente actualizada."
            edit_payload["evidences"].append(
                {
                    "id": "ev_admin_signo_alarma",
                    "tipo": "signo",
                    "descripcion": "Signo de alerta agregado en edición.",
                    "resultado": "positivo",
                    "valor_medido": None,
                    "unidad": "no_aplica",
                    "dia_inicio": 2,
                    "orden_temporal": 4,
                    "visible_inicio": False,
                    "es_alarma": True,
                }
            )
            edit_payload["risk_factors"][0]["valor"] = "desconocido"
            edit_payload["statements"][0]["texto"] = "Declaración actualizada en edición."

            update_resp = client.put(
                f"/admin/cases/{case_id}",
                headers=_auth_headers(),
                json=edit_payload,
            )
            assert update_resp.status_code == 200, update_resp.text
            updated = update_resp.json()
            assert updated["case"]["id"] == case_id
            assert updated["case"]["titulo"] == "Cuadro febril actualizado desde administración"
            assert updated["patient"]["id"] == patient_uuid
            assert float(updated["patient"]["edad_anios"]) == 32.0
            assert len(updated["evidences"]) == 4
            assert updated["risk_factors"][0]["valor"] == "desconocido"

            refetched = client.get(f"/admin/cases/{case_id}", headers=_auth_headers())
            assert refetched.status_code == 200
            assert refetched.json()["statements"][0]["texto"] == "Declaración actualizada en edición."
    finally:
        _cleanup([case_id], created_sessions)


def test_admin_validation_errors_return_field_map_and_atomic_rollback(monkeypatch) -> None:
    """Errores 422 devuelven errors[].field y jamás dejan cambios parciales en PostgreSQL."""
    monkeypatch.setattr(settings, "admin_api_token", ADMIN_TEST_TOKEN)
    bad_create_id = "caso_admin_rollback_01"
    valid_id = "caso_admin_valido_02"

    try:
        with TestClient(main.app) as client:
            # 1) Formato inválido de ID + resultado fuera de dominio + día < 0 + embarazo inconsistente
            invalid_create = _sample_case_payload(bad_create_id)
            invalid_create["patient"]["sexo"] = "masculino"
            invalid_create["patient"]["embarazo"] = "positivo"
            invalid_create["evidences"][0]["id"] = "Ev-Mala Con Espacios"
            invalid_create["evidences"][1]["resultado"] = "desconocido"
            invalid_create["evidences"][2]["dia_inicio"] = -1

            resp1 = client.post("/admin/cases", headers=_auth_headers(), json=invalid_create)
            assert resp1.status_code == 422
            fields1 = {item["field"] for item in resp1.json()["errors"]}
            assert "evidences.0.id" in fields1
            assert "evidences.1.resultado" in fields1
            assert "evidences.2.dia_inicio" in fields1
            assert "patient" in fields1 or "patient.embarazo" in fields1

            with SessionLocal() as db:
                assert db.get(Case, bad_create_id) is None

            # 2) IDs duplicados y colisión cruzada entre secciones
            dup_payload = _sample_case_payload(bad_create_id)
            dup_payload["risk_factors"].append(
                {
                    "id": "ev_admin_cefalea",
                    "categoria": "patologico",
                    "descripcion": "Colisión con ID de evidencia.",
                    "valor": "positivo",
                    "visible_inicio": False,
                }
            )
            resp2 = client.post("/admin/cases", headers=_auth_headers(), json=dup_payload)
            assert resp2.status_code == 422
            assert any(
                item["field"] == "risk_factors.1.id" for item in resp2.json()["errors"]
            )
            with SessionLocal() as db:
                assert db.get(Case, bad_create_id) is None

            # 3) Crear caso válido y verificar que un PUT que intenta mutar IDs o mandar dato inválido hace rollback
            ok_resp = client.post(
                "/admin/cases",
                headers=_auth_headers(),
                json=_sample_case_payload(valid_id),
            )
            assert ok_resp.status_code == 201
            saved = ok_resp.json()

            bad_put_id = deepcopy(saved)
            bad_put_id["case"]["titulo"] = "No debe guardarse"
            bad_put_id["case"]["id"] = "otro_id_distinto"
            put_resp1 = client.put(
                f"/admin/cases/{valid_id}", headers=_auth_headers(), json=bad_put_id
            )
            assert put_resp1.status_code == 422
            assert any(item["field"] == "case.id" for item in put_resp1.json()["errors"])

            bad_put_patient = deepcopy(saved)
            bad_put_patient["case"]["titulo"] = "Tampoco debe guardarse"
            bad_put_patient["patient"]["id"] = "00000000-0000-0000-0000-000000000099"
            put_resp2 = client.put(
                f"/admin/cases/{valid_id}", headers=_auth_headers(), json=bad_put_patient
            )
            assert put_resp2.status_code == 422
            assert any(item["field"] == "patient.id" for item in put_resp2.json()["errors"])

            with SessionLocal() as db:
                persisted = db.get(Case, valid_id)
                assert persisted is not None
                assert persisted.titulo == "Cuadro febril vespertino de prueba administrativa"
    finally:
        _cleanup([bad_create_id, valid_id])


def test_admin_conflicts_409_on_duplicate_ids_and_referenced_child_deletion(monkeypatch) -> None:
    """Devuelve 409 ante case.id/patient.id duplicados o borrado de ítems referenciados en sesión."""
    monkeypatch.setattr(settings, "admin_api_token", ADMIN_TEST_TOKEN)
    case_id = "caso_admin_conflicto_01"
    other_case_id = "caso_admin_conflicto_02"
    created_sessions: list[str] = []

    try:
        with TestClient(main.app) as client:
            created = client.post(
                "/admin/cases",
                headers=_auth_headers(),
                json=_sample_case_payload(case_id),
            )
            assert created.status_code == 201
            created_data = created.json()

            # Caso duplicado -> 409
            dup_case = client.post(
                "/admin/cases",
                headers=_auth_headers(),
                json=_sample_case_payload(case_id),
            )
            assert dup_case.status_code == 409
            assert any(item["field"] == "case.id" for item in dup_case.json()["errors"])

            # Paciente duplicado en otro caso -> 409
            dup_patient_payload = _sample_case_payload(other_case_id)
            dup_patient_payload["patient"]["id"] = created_data["patient"]["id"]
            dup_patient = client.post(
                "/admin/cases", headers=_auth_headers(), json=dup_patient_payload
            )
            assert dup_patient.status_code == 409
            assert any(
                item["field"] == "patient.id" for item in dup_patient.json()["errors"]
            )

            # Abrir sesión y revelar una evidencia; intentar borrarla en PUT debe dar 409
            sess = client.post(
                "/sessions",
                json={"case_id": case_id, "difficulty": "normal"},
            ).json()
            sid = sess["id"]
            created_sessions.append(sid)
            rev = client.post(
                f"/sessions/{sid}/actions",
                json={
                    "action_type": "revelar_evidencia",
                    "target_id": "ev_admin_cefalea",
                },
            )
            assert rev.status_code == 200

            delete_ref_payload = deepcopy(created_data)
            delete_ref_payload["evidences"] = [
                ev
                for ev in delete_ref_payload["evidences"]
                if ev["id"] != "ev_admin_cefalea"
            ]
            del_resp = client.put(
                f"/admin/cases/{case_id}",
                headers=_auth_headers(),
                json=delete_ref_payload,
            )
            assert del_resp.status_code == 409
            assert any(
                item["field"] == "evidences" for item in del_resp.json()["errors"]
            )
            with SessionLocal() as db:
                assert db.get(Evidence, (case_id, "ev_admin_cefalea")) is not None
    finally:
        _cleanup([case_id, other_case_id], created_sessions)


def test_admin_edit_seeded_case_preserves_ids_json_and_session_compatibility(
    monkeypatch,
) -> None:
    """Editar un caso sembrado conserva IDs, JSON semilla y compatibilidad con Prolog."""
    monkeypatch.setattr(settings, "admin_api_token", ADMIN_TEST_TOKEN)
    original_json = json.loads(FEVER_JSON_PATH.read_text(encoding="utf-8"))
    created_sessions: list[str] = []

    try:
        with TestClient(main.app) as client:
            detail_resp = client.get(
                "/admin/cases/caso_fiebre_01", headers=_auth_headers()
            )
            assert detail_resp.status_code == 200
            detail = detail_resp.json()
            original_patient_id = detail["patient"]["id"]

            edit_payload = deepcopy(detail)
            edit_payload["case"]["titulo"] = "Fiebre persistente (edición administrativa verificada)"

            put_resp = client.put(
                "/admin/cases/caso_fiebre_01",
                headers=_auth_headers(),
                json=edit_payload,
            )
            assert put_resp.status_code == 200, put_resp.text
            updated = put_resp.json()
            assert updated["case"]["id"] == "caso_fiebre_01"
            assert updated["patient"]["id"] == original_patient_id

            # El JSON semilla permanece intacto en disco (incluyendo rules_metadata y demo_sequence)
            current_json = json.loads(FEVER_JSON_PATH.read_text(encoding="utf-8"))
            assert current_json.get("rules_metadata") == original_json.get("rules_metadata")
            assert current_json.get("demo_sequence") == original_json.get("demo_sequence")

            # Abrir sesión y consultar en SWI-Prolog sigue funcionando sin errores
            sess_resp = client.post(
                "/sessions",
                json={"case_id": "caso_fiebre_01", "difficulty": "normal"},
            )
            assert sess_resp.status_code == 201, sess_resp.text
            sid = sess_resp.json()["id"]
            created_sessions.append(sid)

            rev_resp = client.post(
                f"/sessions/{sid}/actions",
                json={"action_type": "revelar_evidencia", "target_id": "ev_fiebre_alta"},
            )
            assert rev_resp.status_code == 200, rev_resp.text
            assert rev_resp.json()["session"]["evaluacion_prolog"]
    finally:
        with SessionLocal() as db:
            for sid in created_sessions:
                sess = db.get(SessionModel, UUID(sid))
                if sess is not None:
                    db.delete(sess)
            db.flush()
            load_case_file(db, FEVER_JSON_PATH, overwrite_existing=True)
            db.commit()
            prolog_engine.sync_facts_from_db(db)


def test_admin_put_referenced_candidate_and_flush_failure_rollback_atomically(
    monkeypatch,
) -> None:
    """Conflicto 409 por candidata usada en cierre y fallo en flush hacen rollback total."""
    monkeypatch.setattr(settings, "admin_api_token", ADMIN_TEST_TOKEN)
    case_id = "caso_admin_rollback_put_01"
    created_sessions: list[str] = []

    try:
        with TestClient(main.app) as client:
            created = client.post(
                "/admin/cases",
                headers=_auth_headers(),
                json=_sample_case_payload(case_id),
            )
            assert created.status_code == 201
            saved = created.json()

            # Crear sesión, revelar evidencia y cerrar eligiendo una candidata -> referenciada en session_reports
            sess_resp = client.post(
                "/sessions",
                json={"case_id": case_id, "difficulty": "normal"},
            )
            assert sess_resp.status_code == 201
            sid = sess_resp.json()["id"]
            created_sessions.append(sid)

            rev_resp = client.post(
                f"/sessions/{sid}/actions",
                json={
                    "action_type": "revelar_evidencia",
                    "target_id": "ev_admin_cefalea",
                },
            )
            assert rev_resp.status_code == 200

            finish_resp = client.post(
                f"/sessions/{sid}/finish",
                json={"user_diagnosis": "enf_admin_a", "justificacion": "Cierre de prueba"},
            )
            assert finish_resp.status_code == 200

            # Intentar eliminar la candidata referenciada y alterar título/edad a la vez -> 409 + cero cambios parciales
            conflict_payload = deepcopy(saved)
            conflict_payload["case"]["titulo"] = "No debe aplicarse parcialmente"
            conflict_payload["patient"]["edad_anios"] = 99
            conflict_payload["candidates"] = [
                c for c in conflict_payload["candidates"] if c["id"] != "enf_admin_a"
            ]
            del_cand_resp = client.put(
                f"/admin/cases/{case_id}",
                headers=_auth_headers(),
                json=conflict_payload,
            )
            assert del_cand_resp.status_code == 409
            assert any(
                item["field"] == "candidates" for item in del_cand_resp.json()["errors"]
            )

            with SessionLocal() as db:
                row = db.get(Case, case_id)
                assert row is not None
                assert row.titulo == "Cuadro febril vespertino de prueba administrativa"
                patient_row = db.get(Patient, UUID(saved["patient"]["id"]))
                assert patient_row is not None
                assert float(patient_row.edad_anios) == 31.0

            # Simular excepción a mitad de actualización después de mutar case.titulo -> rollback total
            def _boom(*_args, **_kwargs):
                raise RuntimeError("Fallo simulado a mitad de transacción")

            failing_payload = deepcopy(saved)
            failing_payload["case"]["titulo"] = "Título intermedio que debe revertirse"
            with monkeypatch.context() as m:
                m.setattr(case_admin, "_upsert_case_children", _boom)
                with TestClient(main.app, raise_server_exceptions=True) as err_client:
                    try:
                        err_client.put(
                            f"/admin/cases/{case_id}",
                            headers=_auth_headers(),
                            json=failing_payload,
                        )
                    except RuntimeError:
                        pass

            with SessionLocal() as db:
                row = db.get(Case, case_id)
                assert row is not None
                assert row.titulo == "Cuadro febril vespertino de prueba administrativa"
    finally:
        _cleanup([case_id], created_sessions)


def test_admin_concurrent_post_same_case_id_returns_single_201_and_409(
    monkeypatch,
) -> None:
    """Dos POST simultáneos con el mismo case_id devuelven uno 201 y otro 409 sin 500."""
    monkeypatch.setattr(settings, "admin_api_token", ADMIN_TEST_TOKEN)
    case_id = "caso_admin_concurrencia_01"

    try:
        with TestClient(main.app) as client:
            payload = _sample_case_payload(case_id)

            def _submit() -> int:
                resp = client.post(
                    "/admin/cases",
                    headers=_auth_headers(),
                    json=deepcopy(payload),
                )
                return resp.status_code

            with ThreadPoolExecutor(max_workers=2) as pool:
                statuses = sorted(list(pool.map(lambda _: _submit(), range(2))))

            assert statuses == [201, 409]
    finally:
        _cleanup([case_id])


def test_admin_created_case_syncs_knowledge_base_and_fires_generic_alarm(
    monkeypatch,
) -> None:
    """Un caso creado desde admin se refleja en knowledge-base y activa r_alarm_ref_prioritaria."""
    monkeypatch.setattr(settings, "admin_api_token", ADMIN_TEST_TOKEN)
    case_id = "caso_admin_alarma_kb_01"
    created_sessions: list[str] = []

    try:
        payload = _sample_case_payload(case_id)
        payload["evidences"].append(
            {
                "id": "ev_admin_alerta_critica",
                "tipo": "signo",
                "descripcion": "Signo crítico de referencia inmediata.",
                "resultado": "positivo",
                "valor_medido": None,
                "unidad": "no_aplica",
                "dia_inicio": 1,
                "orden_temporal": 4,
                "visible_inicio": False,
                "es_alarma": True,
            }
        )

        with TestClient(main.app) as client:
            created = client.post(
                "/admin/cases", headers=_auth_headers(), json=payload
            )
            assert created.status_code == 201, created.text

            kb_resp = client.get("/admin/knowledge-base", headers=_auth_headers())
            assert kb_resp.status_code == 200
            kb_case = next(
                (item for item in kb_resp.json()["casos"] if item["caso_id"] == case_id),
                None,
            )
            assert kb_case is not None
            assert kb_case["pacientes"]["estado"] == "integrada"
            assert kb_case["candidatas"]["estado"] == "integrada"
            assert any(
                h["id"] == "ev_admin_alerta_critica"
                for h in kb_case["evidencias"]["hechos"]
            )

            sess_resp = client.post(
                "/sessions",
                json={"case_id": case_id, "difficulty": "normal"},
            )
            assert sess_resp.status_code == 201
            sid = sess_resp.json()["id"]
            created_sessions.append(sid)

            rev_resp = client.post(
                f"/sessions/{sid}/actions",
                json={
                    "action_type": "revelar_evidencia",
                    "target_id": "ev_admin_alerta_critica",
                },
            )
            assert rev_resp.status_code == 200, rev_resp.text
            sess_data = rev_resp.json()["session"]
            assert sess_data["requiere_referencia"] is True
            assert {
                (a["evidencia_id"], a["regla_id"]) for a in sess_data["alarmas"]
            } >= {("ev_admin_alerta_critica", "r_alarm_ref_prioritaria")}
    finally:
        _cleanup([case_id], created_sessions)


def test_admin_edit_preserves_null_and_zero_dia_inicio_when_editing_title(
    monkeypatch,
) -> None:
    """Preserva dia_inicio=None y dia_inicio=0 al cargar y editar otro campo, y rechaza <0."""
    monkeypatch.setattr(settings, "admin_api_token", ADMIN_TEST_TOKEN)
    case_id = "caso_admin_dia_inicio_01"

    try:
        payload = _sample_case_payload(case_id)
        payload["evidences"][0]["dia_inicio"] = None
        payload["evidences"][1]["dia_inicio"] = 0
        payload["evidences"][2]["dia_inicio"] = 2

        with TestClient(main.app) as client:
            created = client.post(
                "/admin/cases", headers=_auth_headers(), json=payload
            )
            assert created.status_code == 201, created.text
            created_evs = {
                ev["id"]: ev["dia_inicio"] for ev in created.json()["evidences"]
            }
            assert created_evs["ev_admin_cefalea"] is None
            assert created_evs["ev_admin_febricula"] == 0
            assert created_evs["ev_admin_pcr_basal"] == 2

            fetched = client.get(f"/admin/cases/{case_id}", headers=_auth_headers())
            assert fetched.status_code == 200
            detail = fetched.json()
            fetched_evs = {
                ev["id"]: ev["dia_inicio"] for ev in detail["evidences"]
            }
            assert fetched_evs["ev_admin_cefalea"] is None
            assert fetched_evs["ev_admin_febricula"] == 0
            assert fetched_evs["ev_admin_pcr_basal"] == 2

            # Editar únicamente el título conservando null, 0 y 2
            edit_payload = deepcopy(detail)
            edit_payload["case"]["titulo"] = "Título actualizado preservando días exactos"
            updated = client.put(
                f"/admin/cases/{case_id}",
                headers=_auth_headers(),
                json=edit_payload,
            )
            assert updated.status_code == 200, updated.text
            updated_evs = {
                ev["id"]: ev["dia_inicio"] for ev in updated.json()["evidences"]
            }
            assert updated_evs["ev_admin_cefalea"] is None
            assert updated_evs["ev_admin_febricula"] == 0
            assert updated_evs["ev_admin_pcr_basal"] == 2

            refetched = client.get(f"/admin/cases/{case_id}", headers=_auth_headers())
            assert refetched.status_code == 200
            refetched_evs = {
                ev["id"]: ev["dia_inicio"] for ev in refetched.json()["evidences"]
            }
            assert refetched_evs["ev_admin_cefalea"] is None
            assert refetched_evs["ev_admin_febricula"] == 0
            assert refetched_evs["ev_admin_pcr_basal"] == 2

            with SessionLocal() as db:
                ev_null = db.get(Evidence, (case_id, "ev_admin_cefalea"))
                ev_zero = db.get(Evidence, (case_id, "ev_admin_febricula"))
                ev_two = db.get(Evidence, (case_id, "ev_admin_pcr_basal"))
                assert ev_null is not None and ev_null.dia_inicio is None
                assert ev_zero is not None and ev_zero.dia_inicio == 0
                assert ev_two is not None and ev_two.dia_inicio == 2

            # dia_inicio < 0 debe rechazarse con 422 en el campo exacto
            bad_neg = deepcopy(detail)
            bad_neg["evidences"][1]["dia_inicio"] = -1
            bad_resp = client.put(
                f"/admin/cases/{case_id}",
                headers=_auth_headers(),
                json=bad_neg,
            )
            assert bad_resp.status_code == 422
            assert any(
                item["field"] == "evidences.1.dia_inicio"
                for item in bad_resp.json()["errors"]
            )
    finally:
        _cleanup([case_id])


def test_admin_post_rolls_back_and_allows_retry_when_prolog_sync_fails(
    monkeypatch,
) -> None:
    """Si falla la recarga Prolog en POST, revierte PostgreSQL (503) y permite reintentar sin 409."""
    monkeypatch.setattr(settings, "admin_api_token", ADMIN_TEST_TOKEN)
    case_id = "caso_admin_sync_retry_post_01"

    try:
        payload = _sample_case_payload(case_id)
        with TestClient(main.app) as client:
            with monkeypatch.context() as m:
                def _fail_sync(*_args, **_kwargs):
                    raise RuntimeError("fallo simulado prolog")

                m.setattr(prolog_engine, "sync_facts_from_db", _fail_sync)
                fail_resp = client.post(
                    "/admin/cases", headers=_auth_headers(), json=payload
                )

            assert fail_resp.status_code == 503
            body = fail_resp.json()
            assert body["code"] == "prolog_sync_failed"
            assert body["retryable"] is True
            assert "revert" in body["detail"].lower()

            # El caso NO quedó persistido en PostgreSQL
            missing = client.get(f"/admin/cases/{case_id}", headers=_auth_headers())
            assert missing.status_code == 404
            with SessionLocal() as db:
                assert db.get(Case, case_id) is None

            # Los hechos previos en Prolog siguen íntegros
            kb_before_retry = client.get(
                "/admin/knowledge-base", headers=_auth_headers()
            )
            assert kb_before_retry.status_code == 200
            assert any(
                item["caso_id"] == "caso_fiebre_01"
                for item in kb_before_retry.json()["casos"]
            )

            # Reintentar exactamente el mismo POST tras recuperar Prolog -> 201 (no 409)
            retry_resp = client.post(
                "/admin/cases", headers=_auth_headers(), json=payload
            )
            assert retry_resp.status_code == 201, retry_resp.text
            kb_after_retry = client.get(
                "/admin/knowledge-base", headers=_auth_headers()
            )
            assert kb_after_retry.status_code == 200
            assert any(
                item["caso_id"] == case_id
                for item in kb_after_retry.json()["casos"]
            )
    finally:
        _cleanup([case_id])


def test_admin_put_rolls_back_and_allows_retry_when_prolog_sync_fails(
    monkeypatch,
) -> None:
    """Si falla la recarga Prolog en PUT, revierte cambios en PostgreSQL (503) y permite reintentar."""
    monkeypatch.setattr(settings, "admin_api_token", ADMIN_TEST_TOKEN)
    case_id = "caso_admin_sync_retry_put_01"

    try:
        with TestClient(main.app) as client:
            created = client.post(
                "/admin/cases",
                headers=_auth_headers(),
                json=_sample_case_payload(case_id),
            )
            assert created.status_code == 201
            saved = created.json()

            edit_payload = deepcopy(saved)
            edit_payload["case"]["titulo"] = "Título actualizado tras recuperar Prolog"
            edit_payload["evidences"][0]["dia_inicio"] = None
            edit_payload["evidences"][1]["dia_inicio"] = 0

            with monkeypatch.context() as m:
                def _fail_sync(*_args, **_kwargs):
                    raise RuntimeError("fallo simulado prolog en put")

                m.setattr(prolog_engine, "sync_facts_from_db", _fail_sync)
                fail_put = client.put(
                    f"/admin/cases/{case_id}",
                    headers=_auth_headers(),
                    json=edit_payload,
                )

            assert fail_put.status_code == 503
            body = fail_put.json()
            assert body["code"] == "prolog_sync_failed"
            assert body["retryable"] is True

            # PostgreSQL conservó el título original intacto
            with SessionLocal() as db:
                row = db.get(Case, case_id)
                assert row is not None
                assert row.titulo == "Cuadro febril vespertino de prueba administrativa"

            # Reintentar exactamente el mismo PUT -> 200 OK y reflejado en BD y knowledge-base
            retry_put = client.put(
                f"/admin/cases/{case_id}",
                headers=_auth_headers(),
                json=edit_payload,
            )
            assert retry_put.status_code == 200, retry_put.text
            assert retry_put.json()["case"]["titulo"] == "Título actualizado tras recuperar Prolog"

            with SessionLocal() as db:
                row = db.get(Case, case_id)
                assert row is not None
                assert row.titulo == "Título actualizado tras recuperar Prolog"

            kb_resp = client.get("/admin/knowledge-base", headers=_auth_headers())
            assert kb_resp.status_code == 200
            kb_case = next(
                (item for item in kb_resp.json()["casos"] if item["caso_id"] == case_id),
                None,
            )
            assert kb_case is not None
            assert kb_case["titulo"] == "Título actualizado tras recuperar Prolog"
    finally:
        _cleanup([case_id])


def test_admin_concurrent_saves_of_two_distinct_cases_both_reflected_in_prolog(
    monkeypatch,
) -> None:
    """Dos guardados paralelos de casos distintos no se sobrescriben y ambos quedan en Prolog."""
    monkeypatch.setattr(settings, "admin_api_token", ADMIN_TEST_TOKEN)
    case_a = "caso_admin_paralelo_a"
    case_b = "caso_admin_paralelo_b"

    try:
        with TestClient(main.app) as client:
            payload_a = _sample_case_payload(case_a)
            payload_a["case"]["titulo"] = "Caso paralelo A inicial"
            payload_b = _sample_case_payload(case_b)
            payload_b["case"]["titulo"] = "Caso paralelo B inicial"

            def _create(payload: dict) -> tuple[int, dict]:
                resp = client.post(
                    "/admin/cases",
                    headers=_auth_headers(),
                    json=deepcopy(payload),
                )
                return resp.status_code, resp.json()

            with ThreadPoolExecutor(max_workers=2) as pool:
                results_create = list(pool.map(_create, [payload_a, payload_b]))

            assert [status for status, _ in results_create] == [201, 201]

            loaded_after_create = {
                item["caso_id"]: item["titulo"]
                for item in prolog_engine.list_loaded_cases()
            }
            assert loaded_after_create.get(case_a) == "Caso paralelo A inicial"
            assert loaded_after_create.get(case_b) == "Caso paralelo B inicial"

            # También guardar dos ediciones en paralelo y confirmar que ambas permanecen en Prolog
            edit_a = deepcopy(results_create[0][1])
            edit_a["case"]["titulo"] = "Caso paralelo A editado"
            edit_b = deepcopy(results_create[1][1])
            edit_b["case"]["titulo"] = "Caso paralelo B editado"

            def _update(args: tuple[str, dict]) -> int:
                cid, body = args
                resp = client.put(
                    f"/admin/cases/{cid}",
                    headers=_auth_headers(),
                    json=body,
                )
                return resp.status_code

            with ThreadPoolExecutor(max_workers=2) as pool:
                update_statuses = list(
                    pool.map(_update, [(case_a, edit_a), (case_b, edit_b)])
                )

            assert update_statuses == [200, 200]

            loaded_after_edit = {
                item["caso_id"]: item["titulo"]
                for item in prolog_engine.list_loaded_cases()
            }
            assert loaded_after_edit.get(case_a) == "Caso paralelo A editado"
            assert loaded_after_edit.get(case_b) == "Caso paralelo B editado"

            kb_resp = client.get("/admin/knowledge-base", headers=_auth_headers())
            assert kb_resp.status_code == 200
            kb_titles = {
                item["caso_id"]: item["titulo"]
                for item in kb_resp.json()["casos"]
            }
            assert kb_titles.get(case_a) == "Caso paralelo A editado"
            assert kb_titles.get(case_b) == "Caso paralelo B editado"
    finally:
        _cleanup([case_a, case_b])


def test_admin_prolog_only_publishes_committed_changes(monkeypatch) -> None:
    """Prolog no publica cambios sin confirmar si falla commit() y solo publica tras commit."""
    monkeypatch.setattr(settings, "admin_api_token", ADMIN_TEST_TOKEN)
    case_id = "caso_admin_uncommitted_01"

    try:
        payload = _sample_case_payload(case_id)
        events: list[str] = []

        orig_validate = prolog_engine.validate_facts_from_db
        orig_sync = prolog_engine.sync_facts_from_db

        def _spy_validate(db, only_active: bool = True):
            with SessionLocal() as check_db:
                assert check_db.get(Case, case_id) is None
            loaded_ids_before_commit = {
                item["caso_id"] for item in prolog_engine.list_loaded_cases()
            }
            assert case_id not in loaded_ids_before_commit
            events.append("validate_pre_commit")
            return orig_validate(db, only_active=only_active)

        def _spy_sync(db, only_active: bool = True):
            with SessionLocal() as check_db:
                assert check_db.get(Case, case_id) is not None
            events.append("sync_post_commit")
            return orig_sync(db, only_active=only_active)

        with TestClient(main.app) as client:
            with monkeypatch.context() as m:
                m.setattr(prolog_engine, "validate_facts_from_db", _spy_validate)
                m.setattr(prolog_engine, "sync_facts_from_db", _spy_sync)

                ok_resp = client.post(
                    "/admin/cases", headers=_auth_headers(), json=payload
                )
                assert ok_resp.status_code == 201

            assert events == ["validate_pre_commit", "sync_post_commit"]

            # Si falla commit() de un caso nuevo antes de sincronizar, Prolog nunca publica cambios sin confirmar
            unconfirmed_id = "caso_admin_commit_fallido_01"
            unconfirmed_payload = _sample_case_payload(unconfirmed_id)
            sync_calls_on_commit_fail: list[str] = []

            def _record_unexpected_sync(*_args, **_kwargs):
                sync_calls_on_commit_fail.append("called")
                return 0

            from app.services import case_admin as _case_admin_mod

            orig_load = _case_admin_mod.prolog_engine.validate_facts_from_db

            def _fail_after_validate(db, only_active: bool = True):
                orig_load(db, only_active=only_active)

                def _boom_commit():
                    raise RuntimeError("fallo simulado en commit")

                db.commit = _boom_commit  # type: ignore[method-assign]
                return 0

            with monkeypatch.context() as m:
                m.setattr(
                    prolog_engine, "validate_facts_from_db", _fail_after_validate
                )
                m.setattr(
                    prolog_engine, "sync_facts_from_db", _record_unexpected_sync
                )
                raised = False
                with SessionLocal() as tmp_db:
                    try:
                        _case_admin_mod.create_admin_case(
                            tmp_db, unconfirmed_payload
                        )
                    except RuntimeError:
                        raised = True
                assert raised is True

            assert sync_calls_on_commit_fail == []
            assert unconfirmed_id not in {
                item["caso_id"] for item in prolog_engine.list_loaded_cases()
            }
            with SessionLocal() as check_db:
                assert check_db.get(Case, unconfirmed_id) is None
    finally:
        _cleanup([case_id, "caso_admin_commit_fallido_01"])
