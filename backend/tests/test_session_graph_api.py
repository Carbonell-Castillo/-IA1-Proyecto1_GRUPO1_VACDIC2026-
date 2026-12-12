"""Pruebas del grafo clínico enfermedad-síntoma-medicamento en FastAPI y SWI-Prolog."""

from pathlib import Path
from uuid import UUID, uuid4

from fastapi.testclient import TestClient
from sqlalchemy import select

from app import main
from app.config import settings
from app.db import SessionLocal
from app.models import Case, Medication, Session, SessionReport
from app.routers.sessions import _extract_positive_patient_atoms, _extract_revealed_context
from app.services.medication_loader import load_medications_file
from app.services.prolog_engine import ALLOWED_PREGNANCY_STATES, prolog_engine

MED_CATALOG_PATH = Path(settings.medication_seed_path)


def _cleanup_sessions(session_ids: list[str]) -> None:
    if not session_ids:
        return
    with SessionLocal() as db:
        for sid in session_ids:
            row = db.get(Session, UUID(sid))
            if row is not None:
                db.delete(row)
        db.commit()


def test_graph_api_matches_direct_prolog_output_for_known_query() -> None:
    """El endpoint del grafo devuelve exactamente nodos y aristas generados por SWI-Prolog."""
    created_sessions: list[str] = []
    try:
        with TestClient(main.app) as client:
            create_resp = client.post(
                "/sessions",
                json={"case_id": "caso_digestivo_01", "difficulty": "normal"},
            )
            assert create_resp.status_code == 201, create_resp.text
            session_data = create_resp.json()
            sid = session_data["id"]
            created_sessions.append(sid)

            acciones = session_data["acciones_disponibles"]
            to_reveal: list[tuple[str, str]] = []
            for item in acciones.get("sintoma", []):
                to_reveal.append((item["action_type"], item["id"]))
            for item in acciones.get("signo", []):
                to_reveal.append((item["action_type"], item["id"]))
            for item in acciones.get("prueba", []):
                to_reveal.append((item["action_type"], item["id"]))
            for item in acciones.get("antecedente", []):
                to_reveal.append((item["action_type"], item["id"]))

            assert to_reveal, "Se esperaban acciones disponibles en caso_digestivo_01."
            for action_type, target_id in to_reveal:
                act_resp = client.post(
                    f"/sessions/{sid}/actions",
                    json={"action_type": action_type, "target_id": target_id},
                )
                assert act_resp.status_code == 200, act_resp.text

            first_candidate = session_data["evaluacion_prolog"][0]["id"]
            finish_resp = client.post(
                f"/sessions/{sid}/finish",
                json={
                    "user_diagnosis": first_candidate,
                    "clinical_notes": "Cierre de prueba para grafo clínico.",
                },
            )
            assert finish_resp.status_code == 200, finish_resp.text

            graph_resp = client.get(f"/sessions/{sid}/graph")
            assert graph_resp.status_code == 200, graph_resp.text
            payload = graph_resp.json()

            nodes = payload["nodes"]
            edges = payload["edges"]
            meta = payload["meta"]

            assert meta["status"] == "closed"
            assert meta["includes_pharmacy"] is True
            assert meta["edge_count"] == len(edges)

            node_ids = {node["id"] for node in nodes}
            assert len(node_ids) == len(nodes)
            node_types = {node["type"] for node in nodes}
            assert {"enfermedad", "sintoma", "medicamento"}.issubset(node_types)

            for edge in edges:
                assert edge["source"] in node_ids
                assert edge["target"] in node_ids
                assert edge["rule_id"]

            with SessionLocal() as db:
                db_session = db.get(Session, UUID(sid))
                assert db_session is not None
                case_obj = db.get(Case, db_session.case_id)
                assert case_obj is not None

                ordered_actions = sorted(
                    db_session.actions,
                    key=lambda act: (act.sequence_order, act.created_at),
                )
                (
                    _rev_ev,
                    _rev_ant,
                    _rev_dec,
                    prolog_evs,
                    prolog_ants,
                    _prolog_decs,
                ) = _extract_revealed_context(case_obj, ordered_actions)

                patient = case_obj.patient
                embarazo_val = (
                    patient.embarazo
                    if patient is not None and patient.embarazo in ALLOWED_PREGNANCY_STATES
                    else "desconocido"
                )
                alergias = (
                    _extract_positive_patient_atoms(patient.alergias) if patient else []
                )
                cronicas = (
                    _extract_positive_patient_atoms(patient.enfermedades_cronicas)
                    if patient
                    else []
                )
                meds = (
                    _extract_positive_patient_atoms(patient.medicamentos_actuales)
                    if patient
                    else []
                )
                alarmas_eval = prolog_engine.evaluar_alarmas(
                    case_id=case_obj.id,
                    session_id=sid,
                    evidencias_reveladas=prolog_evs,
                )
                alarmas_activas = alarmas_eval.get("alarmas") or []
                diag_obj = (
                    db_session.report.engine_diagnosis
                    if db_session.report is not None
                    else None
                )
                direct = prolog_engine.obtener_grafo_sesion(
                    case_id=case_obj.id,
                    candidatas=sorted(c.id for c in case_obj.candidates),
                    evidencias_reveladas=prolog_evs,
                    antecedentes_revelados=prolog_ants,
                    edad_anios=patient.edad_anios if patient else None,
                    peso_kg=patient.peso_kg if patient else None,
                    embarazo=embarazo_val,
                    alergias_positivas=alergias,
                    cronicas_positivas=cronicas,
                    medicamentos_actuales=meds,
                    alarmas_activas=alarmas_activas,
                    diagnostico_objetivo=diag_obj,
                    incluir_farmacia=True,
                )

            api_node_sigs = {(n["type"], n["raw_id"], n["subtype"]) for n in nodes}
            direct_node_sigs = {(n["type"], n["raw_id"], n["subtype"]) for n in direct["nodes"]}
            assert api_node_sigs == direct_node_sigs

            raw_by_prefixed = {n["id"]: n["raw_id"] for n in nodes}
            api_edge_sigs = {
                (
                    raw_by_prefixed[e["source"]],
                    raw_by_prefixed[e["target"]],
                    e["relation_type"],
                    e["rule_id"],
                )
                for e in edges
            }
            direct_edge_sigs = {
                (e["source_raw_id"], e["target_raw_id"], e["relation_type"], e["rule_id"])
                for e in direct["edges"]
            }
            assert api_edge_sigs == direct_edge_sigs
    finally:
        _cleanup_sessions(created_sessions)


def test_graph_respects_progressive_revelation_empty_state_and_session_isolation() -> None:
    """El grafo respeta estado vacío inicial, revelado progresivo I01 y aislamiento entre sesiones."""
    created_sessions: list[str] = []
    try:
        with TestClient(main.app) as client:
            resp_a = client.post(
                "/sessions",
                json={"case_id": "caso_fiebre_01", "difficulty": "normal"},
            )
            resp_b = client.post(
                "/sessions",
                json={"case_id": "caso_fiebre_01", "difficulty": "normal"},
            )
            assert resp_a.status_code == 201, resp_a.text
            assert resp_b.status_code == 201, resp_b.text

            sess_a = resp_a.json()
            sess_b = resp_b.json()
            sid_a = sess_a["id"]
            sid_b = sess_b["id"]
            created_sessions.extend([sid_a, sid_b])

            initial_a = client.get(f"/sessions/{sid_a}/graph")
            initial_b = client.get(f"/sessions/{sid_b}/graph")
            assert initial_a.status_code == 200
            assert initial_b.status_code == 200
            assert initial_a.json()["nodes"] == []
            assert initial_a.json()["edges"] == []
            assert initial_b.json()["nodes"] == []
            assert initial_b.json()["edges"] == []
            assert initial_a.json()["meta"]["empty_reason"]

            sintomas = sess_a["acciones_disponibles"].get("sintoma", [])
            assert len(sintomas) >= 2
            first_symptom = sintomas[0]
            hidden_symptoms = {item["id"] for item in sintomas[1:]}

            reveal_resp = client.post(
                f"/sessions/{sid_a}/actions",
                json={
                    "action_type": first_symptom["action_type"],
                    "target_id": first_symptom["id"],
                },
            )
            assert reveal_resp.status_code == 200, reveal_resp.text

            after_a = client.get(f"/sessions/{sid_a}/graph")
            after_b = client.get(f"/sessions/{sid_b}/graph")
            assert after_a.status_code == 200
            assert after_b.status_code == 200

            graph_a = after_a.json()
            graph_b = after_b.json()

            assert graph_b["nodes"] == []
            assert graph_b["edges"] == []

            node_ids_a = {node["id"] for node in graph_a["nodes"]}
            raw_ids_a = {node["raw_id"] for node in graph_a["nodes"]}
            assert first_symptom["id"] in raw_ids_a
            assert raw_ids_a.isdisjoint(hidden_symptoms)
            for edge in graph_a["edges"]:
                assert edge["source"] in node_ids_a
                assert edge["target"] in node_ids_a
    finally:
        _cleanup_sessions(created_sessions)


def test_graph_errors_for_missing_or_invalid_session() -> None:
    """Devuelve 404 para sesión inexistente y 422 para identificador malformado."""
    with TestClient(main.app) as client:
        missing_resp = client.get(f"/sessions/{uuid4()}/graph")
        assert missing_resp.status_code == 404

        invalid_resp = client.get("/sessions/no-es-uuid/graph")
        assert invalid_resp.status_code == 422


def test_closed_report_graph_stays_immutable_when_medication_is_edited_or_disabled(
    monkeypatch,
) -> None:
    """Al editar o desactivar un medicamento tras cerrar, el grafo histórico y el informe quedan intactos."""
    created_sessions: list[str] = []
    modified_med_catalog = False
    try:
        with TestClient(main.app) as client:
            create_resp = client.post(
                "/sessions",
                json={"case_id": "caso_digestivo_01", "difficulty": "normal"},
            )
            assert create_resp.status_code == 201, create_resp.text
            sid = create_resp.json()["id"]
            created_sessions.append(sid)

            evidences = (
                "ev_nauseas_intensas",
                "ev_vomitos_repetidos",
                "ev_inicio_subito_postprandial",
                "ev_colico_abdominal",
                "ev_diarrea_acuosa",
                "ev_deshidratacion_alarma",
            )
            for target_id in evidences:
                act_resp = client.post(
                    f"/sessions/{sid}/actions",
                    json={"action_type": "revelar_evidencia", "target_id": target_id},
                )
                assert act_resp.status_code == 200, act_resp.text

            finish_resp = client.post(
                f"/sessions/{sid}/finish",
                json={
                    "user_diagnosis": "intoxicacion_alimentaria",
                    "clinical_notes": "Prueba de inmutabilidad histórica tras editar/desactivar medicamento.",
                },
            )
            assert finish_resp.status_code == 200, finish_resp.text

            before_resp = client.get(f"/sessions/{sid}/graph")
            assert before_resp.status_code == 200, before_resp.text
            graph_before = before_resp.json()
            nodes_before = graph_before["nodes"]
            edges_before = graph_before["edges"]
            node_ids_before = {n["id"] for n in nodes_before}

            alarm_nodes = [
                n for n in nodes_before
                if n["type"] == "sintoma"
                and n["raw_id"] == "ev_deshidratacion_alarma"
                and n["subtype"] == "alarma"
            ]
            assert alarm_nodes, f"Se esperaba nodo alarma para ev_deshidratacion_alarma: {nodes_before}"
            assert any(e["relation_type"] == "alarma_clinica" for e in edges_before)
            assert any(e["relation_type"] == "tratamiento_descartado" for e in edges_before)
            for edge in edges_before:
                assert edge["source"] in node_ids_before
                assert edge["target"] in node_ids_before

            med_raw_ids = [n["raw_id"] for n in nodes_before if n["type"] == "medicamento"]
            assert med_raw_ids
            target_med_id = med_raw_ids[0]

            with SessionLocal() as db:
                med_row = db.get(Medication, target_med_id)
                assert med_row is not None
                med_row.nombre = "Medicamento modificado post-cierre"
                med_row.activo = False
                db.commit()
                modified_med_catalog = True
                prolog_engine.sync_facts_from_db(db)

            def _fail_if_called(*_args, **_kwargs):
                raise AssertionError(
                    "El grafo de una sesión cerrada no debe recalcularse en Prolog."
                )

            with monkeypatch.context() as m:
                m.setattr(prolog_engine, "obtener_grafo_sesion", _fail_if_called)
                m.setattr(prolog_engine, "evaluar_alarmas", _fail_if_called)
                m.setattr(prolog_engine, "evaluar_diagnostico", _fail_if_called)

                after_resp = client.get(f"/sessions/{sid}/graph")
                assert after_resp.status_code == 200, after_resp.text
                graph_after = after_resp.json()

            assert graph_after == graph_before
            assert f"medicamento:{target_med_id}" in {
                n["id"] for n in graph_after["nodes"]
            }

            # Una sesión nueva sí debe reflejar el catálogo vigente actualizado.
            new_resp = client.post(
                "/sessions",
                json={"case_id": "caso_digestivo_01", "difficulty": "normal"},
            )
            assert new_resp.status_code == 201, new_resp.text
            sid_new = new_resp.json()["id"]
            created_sessions.append(sid_new)

            for target_id in evidences:
                act_new = client.post(
                    f"/sessions/{sid_new}/actions",
                    json={"action_type": "revelar_evidencia", "target_id": target_id},
                )
                assert act_new.status_code == 200, act_new.text

            finish_new = client.post(
                f"/sessions/{sid_new}/finish",
                json={"user_diagnosis": "intoxicacion_alimentaria", "clinical_notes": "Nueva sesión."},
            )
            assert finish_new.status_code == 200, finish_new.text

            new_graph = client.get(f"/sessions/{sid_new}/graph").json()
            assert f"medicamento:{target_med_id}" not in {
                n["id"] for n in new_graph["nodes"]
            }
    finally:
        if modified_med_catalog:
            with SessionLocal() as db:
                load_medications_file(db, MED_CATALOG_PATH, overwrite_existing=True)
                prolog_engine.sync_facts_from_db(db)
        _cleanup_sessions(created_sessions)


def test_legacy_closed_report_without_graph_snapshot_uses_saved_closure_only(
    monkeypatch,
) -> None:
    """Informes cerrados legados sin grafo_clinico se reconstruyen solo desde el snapshot guardado."""
    created_sessions: list[str] = []
    modified_med_catalog = False
    try:
        with TestClient(main.app) as client:
            create_resp = client.post(
                "/sessions",
                json={"case_id": "caso_digestivo_01", "difficulty": "normal"},
            )
            assert create_resp.status_code == 201, create_resp.text
            sid = create_resp.json()["id"]
            created_sessions.append(sid)

            for target_id in (
                "ev_nauseas_intensas",
                "ev_vomitos_repetidos",
                "ev_inicio_subito_postprandial",
                "ev_colico_abdominal",
                "ev_diarrea_acuosa",
                "ev_deshidratacion_alarma",
            ):
                act_resp = client.post(
                    f"/sessions/{sid}/actions",
                    json={"action_type": "revelar_evidencia", "target_id": target_id},
                )
                assert act_resp.status_code == 200, act_resp.text

            finish_resp = client.post(
                f"/sessions/{sid}/finish",
                json={
                    "user_diagnosis": "intoxicacion_alimentaria",
                    "clinical_notes": "Simulación de informe legado.",
                },
            )
            assert finish_resp.status_code == 200, finish_resp.text

            with SessionLocal() as db:
                report_row = db.scalar(
                    select(SessionReport).where(SessionReport.session_id == UUID(sid))
                )
                assert report_row is not None
                legacy_snapshot = dict(report_row.closure_snapshot or {})
                legacy_snapshot.pop("grafo_clinico", None)
                report_row.closure_snapshot = legacy_snapshot

                med_row = db.get(Medication, "med_ondansetron_4_tab")
                assert med_row is not None
                med_row.nombre = "Ondansetron Editado Legado"
                med_row.activo = False
                db.commit()
                modified_med_catalog = True
                prolog_engine.sync_facts_from_db(db)

            def _fail_if_called(*_args, **_kwargs):
                raise AssertionError(
                    "Un informe cerrado legado no debe consultar Prolog ni el catálogo actual."
                )

            with monkeypatch.context() as m:
                m.setattr(prolog_engine, "obtener_grafo_sesion", _fail_if_called)
                m.setattr(prolog_engine, "evaluar_alarmas", _fail_if_called)
                m.setattr(prolog_engine, "evaluar_diagnostico", _fail_if_called)

                resp = client.get(f"/sessions/{sid}/graph")
                assert resp.status_code == 200, resp.text
                payload = resp.json()

            nodes = payload["nodes"]
            edges = payload["edges"]
            node_ids = {n["id"] for n in nodes}
            assert "medicamento:med_ondansetron_4_tab" in node_ids
            med_node = next(
                n for n in nodes if n["id"] == "medicamento:med_ondansetron_4_tab"
            )
            assert med_node["label"] != "Ondansetron Editado Legado"
            for edge in edges:
                assert edge["source"] in node_ids
                assert edge["target"] in node_ids
    finally:
        if modified_med_catalog:
            with SessionLocal() as db:
                load_medications_file(db, MED_CATALOG_PATH, overwrite_existing=True)
                prolog_engine.sync_facts_from_db(db)
        _cleanup_sessions(created_sessions)
