"""Pruebas reales de persistencia administrativa, recarga Prolog y aislamiento (#28)."""

from copy import deepcopy
from pathlib import Path
from secrets import token_urlsafe
from uuid import UUID

from fastapi.testclient import TestClient
import pytest

from app import main
from app.config import settings
from app.db import SessionLocal
from app.models import Evidence, Medication, Session
from app.services.case_loader import load_case_file, seed_default_cases
from app.services.medication_loader import load_medications_file, seed_default_medications
from app.services.prolog_engine import prolog_engine

ADMIN_TEST_TOKEN = token_urlsafe(32)
RESP_JSON_PATH = Path(settings.seed_data_dir) / "caso_respiratorio_01.json"
FEVER_JSON_PATH = Path(settings.seed_data_dir) / "caso_fiebre_01.json"
MED_CATALOG_PATH = Path(settings.medication_seed_path)


def _auth_headers(token: str = ADMIN_TEST_TOKEN) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _reveal(client: TestClient, session_id: str, action_type: str, target_id: str) -> dict:
    resp = client.post(
        f"/sessions/{session_id}/actions",
        json={"action_type": action_type, "target_id": target_id},
    )
    assert resp.status_code == 200, resp.text
    return resp.json()["session"]


def _cleanup(session_ids: list[str]) -> None:
    with SessionLocal() as db:
        for sid in session_ids:
            row = db.get(Session, UUID(sid))
            if row is not None:
                db.delete(row)
        db.commit()
        load_case_file(db, RESP_JSON_PATH, overwrite_existing=True)
        load_case_file(db, FEVER_JSON_PATH, overwrite_existing=True)
        load_medications_file(db, MED_CATALOG_PATH, overwrite_existing=True)
        prolog_engine.sync_facts_from_db(db)


def test_case_edit_persists_in_db_updates_real_prolog_query_and_isolates_other_cases(
    monkeypatch,
) -> None:
    """Editar es_alarma en un caso actualiza PostgreSQL y SWI-Prolog sin filtrar hechos a otro caso."""
    monkeypatch.setattr(settings, "admin_api_token", ADMIN_TEST_TOKEN)
    created_sessions: list[str] = []

    try:
        with TestClient(main.app) as client:
            detail_resp = client.get(
                "/admin/cases/caso_respiratorio_01", headers=_auth_headers()
            )
            assert detail_resp.status_code == 200
            case_detail = detail_resp.json()

            target_ev = next(
                ev
                for ev in case_detail["evidences"]
                if ev["resultado"] == "positivo" and ev["es_alarma"] is False
            )
            target_ev_id = target_ev["id"]

            # 1) Antes de editar: revelar esa evidencia no dispara alarma en sesión
            sess_before = client.post(
                "/sessions",
                json={"case_id": "caso_respiratorio_01", "difficulty": "normal"},
            ).json()
            created_sessions.append(sess_before["id"])
            before_state = _reveal(
                client, sess_before["id"], "revelar_evidencia", target_ev_id
            )
            assert before_state["requiere_referencia"] is False
            assert before_state["alarmas"] == []

            # 2) Editar es_alarma = true desde Administración y confirmar en PostgreSQL
            put_payload = {
                "case": case_detail["case"],
                "patient": case_detail["patient"],
                "candidates": case_detail["candidates"],
                "evidences": [
                    {**ev, "es_alarma": True}
                    if ev["id"] == target_ev_id
                    else ev
                    for ev in case_detail["evidences"]
                ],
                "risk_factors": case_detail["risk_factors"],
                "statements": case_detail["statements"],
            }
            put_resp = client.put(
                "/admin/cases/caso_respiratorio_01",
                headers=_auth_headers(),
                json=put_payload,
            )
            assert put_resp.status_code == 200, put_resp.text

            with SessionLocal() as db:
                db_ev = db.get(Evidence, ("caso_respiratorio_01", target_ev_id))
                assert db_ev is not None
                assert db_ev.es_alarma is True

            # 3) Después de editar: una nueva sesión refleja la alarma genérica en SWI-Prolog
            sess_after = client.post(
                "/sessions",
                json={"case_id": "caso_respiratorio_01", "difficulty": "normal"},
            ).json()
            created_sessions.append(sess_after["id"])
            after_state = _reveal(
                client, sess_after["id"], "revelar_evidencia", target_ev_id
            )
            assert after_state["requiere_referencia"] is True
            assert {
                "evidencia_id": target_ev_id,
                "regla_id": "r_alarm_ref_prioritaria",
            } in after_state["alarmas"]

            # 4) Aislamiento: caso_fiebre_01 no recibe el hecho editado ni cambia su evaluación
            fever_sess = client.post(
                "/sessions",
                json={"case_id": "caso_fiebre_01", "difficulty": "normal"},
            ).json()
            created_sessions.append(fever_sess["id"])
            fever_action_ids = {
                item["id"]
                for group in fever_sess["acciones_disponibles"].values()
                for item in group
            }
            assert target_ev_id not in fever_action_ids
            fever_state = _reveal(
                client, fever_sess["id"], "revelar_evidencia", "ev_fiebre_alta"
            )
            assert fever_state["requiere_referencia"] is False
            assert fever_state["alarmas"] == []
    finally:
        _cleanup(created_sessions)


def test_deactivating_medication_updates_new_session_report_and_preserves_old_report(
    monkeypatch,
) -> None:
    """Desactivar med_ondansetron_4_tab afecta nuevas sesiones y preserva informes ya cerrados."""
    monkeypatch.setattr(settings, "admin_api_token", ADMIN_TEST_TOKEN)
    created_sessions: list[str] = []

    steps = (
        ("revelar_evidencia", "ev_nauseas_intensas"),
        ("revelar_evidencia", "ev_vomitos_repetidos"),
        ("revelar_evidencia", "ev_colico_abdominal"),
        ("revelar_evidencia", "ev_diarrea_acuosa"),
        ("revelar_antecedente", "ant_ingesta_alimento_riesgo"),
        ("revelar_evidencia", "ev_inicio_subito_postprandial"),
        ("revelar_antecedente", "ant_comensales_afectados"),
    )

    try:
        with TestClient(main.app) as client:
            # 1) Sesión A antes de desactivar -> recomienda med_ondansetron_4_tab
            sess_a = client.post(
                "/sessions",
                json={"case_id": "caso_digestivo_01", "difficulty": "normal"},
            ).json()
            sid_a = sess_a["id"]
            created_sessions.append(sid_a)
            for act_type, target in steps:
                _reveal(client, sid_a, act_type, target)

            finish_a = client.post(
                f"/sessions/{sid_a}/finish",
                json={
                    "user_diagnosis": "intoxicacion_alimentaria",
                    "clinical_notes": "Sesión A previa a desactivar ondansetrón.",
                },
            )
            assert finish_a.status_code == 200
            report_a = finish_a.json()["report"]
            assert report_a["farmacia"]["estado_farmacia"] == "alternativa_recomendada"
            assert any(
                m["medicamento_id"] == "med_ondansetron_4_tab"
                for m in report_a["farmacia"]["recomendados"]
            )
            assert any(
                alt["medicamento_id"] == "med_ondansetron_4_tab"
                for alt in report_a["farmacia"]["alternativas"]
            )

            # 2) Desactivar med_ondansetron_4_tab en Administración y verificar en PostgreSQL
            med_detail = client.get(
                "/admin/medications/med_ondansetron_4_tab", headers=_auth_headers()
            ).json()
            med_payload = deepcopy(med_detail)
            med_payload.pop("prolog_facts", None)
            med_payload["activo"] = False

            put_med = client.put(
                "/admin/medications/med_ondansetron_4_tab",
                headers=_auth_headers(),
                json=med_payload,
            )
            assert put_med.status_code == 200, put_med.text
            assert put_med.json()["activo"] is False

            with SessionLocal() as db:
                db_med = db.get(Medication, "med_ondansetron_4_tab")
                assert db_med is not None
                assert db_med.activo is False

            # 3) Sesión B después de desactivar -> ya no recomienda ni propone ondansetrón
            sess_b = client.post(
                "/sessions",
                json={"case_id": "caso_digestivo_01", "difficulty": "normal"},
            ).json()
            sid_b = sess_b["id"]
            created_sessions.append(sid_b)
            for act_type, target in steps:
                _reveal(client, sid_b, act_type, target)

            finish_b = client.post(
                f"/sessions/{sid_b}/finish",
                json={
                    "user_diagnosis": "intoxicacion_alimentaria",
                    "clinical_notes": "Sesión B posterior a desactivar ondansetrón.",
                },
            )
            assert finish_b.status_code == 200
            report_b = finish_b.json()["report"]
            assert report_b["farmacia"]["estado_farmacia"] == "sin_opcion_segura"
            assert report_b["farmacia"]["recomendados"] == []
            assert report_b["farmacia"]["alternativas"] == []
            assert report_b["recommended_treatments"] == []
            assert all(
                m["medicamento_id"] != "med_ondansetron_4_tab"
                for m in report_b["farmacia"]["recomendados"]
            )
            assert all(
                m["medicamento_id"] != "med_ondansetron_4_tab"
                for m in report_b["farmacia"]["alternativas"]
            )

            # 4) El informe A previo conserva exactamente su contenido original congelado
            persisted_a = client.get(f"/sessions/{sid_a}/report")
            assert persisted_a.status_code == 200
            assert persisted_a.json() == report_a
            assert any(
                m["medicamento_id"] == "med_ondansetron_4_tab"
                for m in persisted_a.json()["farmacia"]["recomendados"]
            )
    finally:
        _cleanup(created_sessions)


def test_editing_medication_contraindication_updates_prolog_filters_immediately(
    monkeypatch,
) -> None:
    """Agregar interacción/contraindicación en catálogo cambia al instante filtros en Prolog."""
    monkeypatch.setattr(settings, "admin_api_token", ADMIN_TEST_TOKEN)
    created_sessions: list[str] = []

    try:
        with TestClient(main.app) as client:
            # Antes: en caso_fiebre_01 (paciente tomando loratadina), acetaminofén es recomendado
            before_resp = prolog_engine.recomendar_tratamiento(
                case_id="caso_fiebre_01",
                session_id="ses_med_filter_before",
                diagnostico_id="dengue",
                edad_anios=28,
                peso_kg=72.0,
                embarazo="no_aplica",
                alergias_positivas=["penicilina"],
                cronicas_positivas=[],
                medicamentos_actuales=["loratadina"],
                alarmas_activas=[],
            )
            assert before_resp["estado_farmacia"] == "alternativa_recomendada"
            assert any(
                m["medicamento_id"] == "med_acetaminofen_500_tab"
                for m in before_resp["recomendados"]
            )

            # Editar med_acetaminofen_500_tab agregando interacción con loratadina
            med_detail = client.get(
                "/admin/medications/med_acetaminofen_500_tab", headers=_auth_headers()
            ).json()
            med_payload = deepcopy(med_detail)
            med_payload.pop("prolog_facts", None)
            if "loratadina" not in med_payload["interacciones"]:
                med_payload["interacciones"].append("loratadina")

            put_resp = client.put(
                "/admin/medications/med_acetaminofen_500_tab",
                headers=_auth_headers(),
                json=med_payload,
            )
            assert put_resp.status_code == 200, put_resp.text
            assert "loratadina" in put_resp.json()["interacciones"]

            with SessionLocal() as db:
                db_med = db.get(Medication, "med_acetaminofen_500_tab")
                assert db_med is not None
                assert "loratadina" in db_med.interacciones

            # Después: Prolog descarta med_acetaminofen_500_tab por interacción con loratadina
            after_resp = prolog_engine.recomendar_tratamiento(
                case_id="caso_fiebre_01",
                session_id="ses_med_filter_after",
                diagnostico_id="dengue",
                edad_anios=28,
                peso_kg=72.0,
                embarazo="no_aplica",
                alergias_positivas=["penicilina"],
                cronicas_positivas=[],
                medicamentos_actuales=["loratadina"],
                alarmas_activas=[],
            )
            assert all(
                m["medicamento_id"] != "med_acetaminofen_500_tab"
                for m in after_resp["recomendados"]
            )
            assert any(
                m["medicamento_id"] == "med_acetaminofen_500_tab"
                and m["categoria"] == "interaccion"
                and m["dato_paciente"] == "loratadina"
                and m["regla_id"] == "r_farm_desc_interaccion"
                for m in after_resp["descartados"]
            )

            # Aislamiento: en caso_respiratorio_01 (paciente con losartán, sin loratadina) sigue apto
            resp_other = prolog_engine.recomendar_tratamiento(
                case_id="caso_respiratorio_01",
                session_id="ses_med_filter_other",
                diagnostico_id="sinusitis",
                edad_anios=34,
                peso_kg=64.0,
                embarazo="negativo",
                alergias_positivas=["penicilina", "amoxicilina"],
                cronicas_positivas=["hipertension_arterial"],
                medicamentos_actuales=["losartan"],
                alarmas_activas=[],
            )
            assert any(
                m["medicamento_id"] == "med_acetaminofen_500_tab"
                for m in resp_other["recomendados"]
            )
    finally:
        _cleanup(created_sessions)


def test_admin_edits_survive_simulated_restart_without_seed_overwrite(
    monkeypatch,
) -> None:
    """Reiniciar seeds + sync_facts_from_db con BD conservada no revierte ediciones ni en BD ni en Prolog."""
    monkeypatch.setattr(settings, "admin_api_token", ADMIN_TEST_TOKEN)
    created_sessions: list[str] = []

    try:
        with TestClient(main.app) as client:
            case_detail = client.get(
                "/admin/cases/caso_respiratorio_01", headers=_auth_headers()
            ).json()
            target_ev_id = next(
                ev["id"]
                for ev in case_detail["evidences"]
                if ev["resultado"] == "positivo" and ev["es_alarma"] is False
            )
            put_case = client.put(
                "/admin/cases/caso_respiratorio_01",
                headers=_auth_headers(),
                json={
                    "case": case_detail["case"],
                    "patient": case_detail["patient"],
                    "candidates": case_detail["candidates"],
                    "evidences": [
                        {**ev, "es_alarma": True}
                        if ev["id"] == target_ev_id
                        else ev
                        for ev in case_detail["evidences"]
                    ],
                    "risk_factors": case_detail["risk_factors"],
                    "statements": case_detail["statements"],
                },
            )
            assert put_case.status_code == 200

            med_detail = client.get(
                "/admin/medications/med_ondansetron_4_tab", headers=_auth_headers()
            ).json()
            med_payload = deepcopy(med_detail)
            med_payload.pop("prolog_facts", None)
            med_payload["activo"] = False
            put_med = client.put(
                "/admin/medications/med_ondansetron_4_tab",
                headers=_auth_headers(),
                json=med_payload,
            )
            assert put_med.status_code == 200

        # Simular reinicio de servidor (lifespan): seeds sin overwrite + sync_facts_from_db
        with SessionLocal() as db:
            seed_default_cases(db)
            seed_default_medications(db)
            prolog_engine.sync_facts_from_db(db)

            db_ev = db.get(Evidence, ("caso_respiratorio_01", target_ev_id))
            db_med = db.get(Medication, "med_ondansetron_4_tab")
            assert db_ev is not None and db_ev.es_alarma is True
            assert db_med is not None and db_med.activo is False

        with TestClient(main.app) as client:
            sess = client.post(
                "/sessions",
                json={"case_id": "caso_respiratorio_01", "difficulty": "normal"},
            ).json()
            created_sessions.append(sess["id"])
            revealed = _reveal(client, sess["id"], "revelar_evidencia", target_ev_id)
            assert revealed["requiere_referencia"] is True
            assert {
                "evidencia_id": target_ev_id,
                "regla_id": "r_alarm_ref_prioritaria",
            } in revealed["alarmas"]

            pharmacy = prolog_engine.recomendar_tratamiento(
                case_id="caso_digestivo_01",
                session_id="ses_restart_sim",
                diagnostico_id="intoxicacion_alimentaria",
                edad_anios=23,
                peso_kg=56.0,
                embarazo="negativo",
                alergias_positivas=["salicilatos"],
                cronicas_positivas=[],
                medicamentos_actuales=["levotiroxina"],
                alarmas_activas=[],
            )
            assert pharmacy["estado_farmacia"] == "sin_opcion_segura"
            assert pharmacy["recomendados"] == []
            assert pharmacy["alternativas"] == []
    finally:
        _cleanup(created_sessions)


def test_medication_reactivation_and_dynamic_flag_preserved_on_rollback(
    monkeypatch,
) -> None:
    """Reactivar medicamento (true -> false -> true) y rollback mantienen bandera dinámica sin fallback estático."""
    monkeypatch.setattr(settings, "admin_api_token", ADMIN_TEST_TOKEN)
    created_sessions: list[str] = []
    steps = (
        ("revelar_evidencia", "ev_nauseas_intensas"),
        ("revelar_evidencia", "ev_vomitos_repetidos"),
        ("revelar_evidencia", "ev_colico_abdominal"),
        ("revelar_evidencia", "ev_diarrea_acuosa"),
        ("revelar_antecedente", "ant_ingesta_alimento_riesgo"),
        ("revelar_evidencia", "ev_inicio_subito_postprandial"),
        ("revelar_antecedente", "ant_comensales_afectados"),
    )

    try:
        with TestClient(main.app) as client:
            med_detail = client.get(
                "/admin/medications/med_ondansetron_4_tab", headers=_auth_headers()
            ).json()
            med_payload = deepcopy(med_detail)
            med_payload.pop("prolog_facts", None)

            # 1) Desactivar med_ondansetron_4_tab -> sin opción segura y sin fallback al estático
            med_payload["activo"] = False
            off_resp = client.put(
                "/admin/medications/med_ondansetron_4_tab",
                headers=_auth_headers(),
                json=med_payload,
            )
            assert off_resp.status_code == 200, off_resp.text

            off_pharmacy = prolog_engine.recomendar_tratamiento(
                case_id="caso_digestivo_01",
                session_id="ses_qa_inactive_before_rb",
                diagnostico_id="intoxicacion_alimentaria",
                edad_anios=23,
                peso_kg=56.0,
                embarazo="negativo",
                alergias_positivas=["salicilatos"],
                cronicas_positivas=[],
                medicamentos_actuales=["levotiroxina"],
                alarmas_activas=[],
            )
            assert off_pharmacy["estado_farmacia"] == "sin_opcion_segura"
            assert off_pharmacy["recomendados"] == []
            assert off_pharmacy["alternativas"] == []

            # 2) Fallo a mitad de load_dynamic_facts: debe restaurar db_catalogo_farmacia_activo y estado inactivo
            original_assert = prolog_engine._assert_clauses_locked

            def _fail_on_probe(clauses):
                if "db_medicamento_indicacion(med_rollback_only, dengue)" in clauses:
                    raise RuntimeError("fallo simulado al afirmar clausulas")
                return original_assert(clauses)

            monkeypatch.setattr(prolog_engine, "_assert_clauses_locked", _fail_on_probe)
            with pytest.raises(RuntimeError, match="fallo simulado"):
                prolog_engine.load_dynamic_facts(
                    [
                        "db_catalogo_farmacia_activo",
                        "db_medicamento_indicacion(med_rollback_only, dengue)",
                    ]
                )
            monkeypatch.setattr(prolog_engine, "_assert_clauses_locked", original_assert)

            # Si db_catalogo_farmacia_activo se hubiera perdido, Prolog haría fallback al catálogo estático
            # y volvería a recomendar med_ondansetron_4_tab. Confirmamos que sigue sin opción segura.
            after_rb_pharmacy = prolog_engine.recomendar_tratamiento(
                case_id="caso_digestivo_01",
                session_id="ses_qa_inactive_after_rb",
                diagnostico_id="intoxicacion_alimentaria",
                edad_anios=23,
                peso_kg=56.0,
                embarazo="negativo",
                alergias_positivas=["salicilatos"],
                cronicas_positivas=[],
                medicamentos_actuales=["levotiroxina"],
                alarmas_activas=[],
            )
            assert after_rb_pharmacy["estado_farmacia"] == "sin_opcion_segura"
            assert after_rb_pharmacy["recomendados"] == []
            assert after_rb_pharmacy["alternativas"] == []

            # 3) Reactivar med_ondansetron_4_tab -> consulta real y base de conocimiento lo recuperan al instante
            med_payload["activo"] = True
            on_resp = client.put(
                "/admin/medications/med_ondansetron_4_tab",
                headers=_auth_headers(),
                json=med_payload,
            )
            assert on_resp.status_code == 200, on_resp.text
            assert on_resp.json()["activo"] is True

            kb_resp = client.get("/admin/knowledge-base", headers=_auth_headers())
            assert kb_resp.status_code == 200, kb_resp.text
            kb_data = kb_resp.json()
            assert "casos" in kb_data
            assert any(
                m["id"] == "med_ondansetron_4_tab" and m["activo"] is True
                for m in kb_data["catalogo_farmacia"]["hechos"]
            )

            sess = client.post(
                "/sessions",
                json={"case_id": "caso_digestivo_01", "difficulty": "normal"},
            ).json()
            sid = sess["id"]
            created_sessions.append(sid)
            for act_type, target in steps:
                _reveal(client, sid, act_type, target)

            finish_resp = client.post(
                f"/sessions/{sid}/finish",
                json={
                    "user_diagnosis": "intoxicacion_alimentaria",
                    "clinical_notes": "Sesión posterior a reactivación de ondansetrón.",
                },
            )
            assert finish_resp.status_code == 200, finish_resp.text
            report = finish_resp.json()["report"]
            assert report["farmacia"]["estado_farmacia"] == "alternativa_recomendada"
            assert any(
                m["medicamento_id"] == "med_ondansetron_4_tab"
                for m in report["farmacia"]["recomendados"]
            )
            assert any(
                alt["medicamento_id"] == "med_ondansetron_4_tab"
                for alt in report["farmacia"]["alternativas"]
            )
    finally:
        _cleanup(created_sessions)
