"""Suite integral automatizada de flujos API con PostgreSQL 17.12 y PySwip reales (#30)."""

from copy import deepcopy
from pathlib import Path
from secrets import token_urlsafe
from uuid import UUID, uuid4

from fastapi.testclient import TestClient
from sqlalchemy import select

from app import main
from app.config import settings
from app.db import SessionLocal
from app.models import Case, Medication, Session, SessionAction, SessionReport
from app.services.case_loader import load_case_file
from app.services.medication_loader import load_medications_file
from app.services.prolog_engine import prolog_engine

ADMIN_TEST_TOKEN = token_urlsafe(32)
RESP_JSON_PATH = Path(settings.seed_data_dir) / "caso_respiratorio_01.json"
MED_CATALOG_PATH = Path(settings.medication_seed_path)


def _auth_headers(token: str = ADMIN_TEST_TOKEN) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _find_action_item(session_payload: dict, target_id: str) -> dict:
    for items in session_payload["acciones_disponibles"].values():
        for item in items:
            if item["id"] == target_id:
                return item
    raise AssertionError(f"Acción no encontrada en acciones_disponibles: {target_id}")


def _cleanup_b30(
    session_ids: list[str],
    *,
    restore_respiratory: bool = False,
    restore_medications: bool = False,
) -> None:
    with SessionLocal() as db:
        for sid in session_ids:
            row = db.get(Session, UUID(sid))
            if row is not None:
                db.delete(row)
        db.commit()

        if restore_respiratory:
            load_case_file(db, RESP_JSON_PATH, overwrite_existing=True)
        if restore_medications:
            load_medications_file(db, MED_CATALOG_PATH, overwrite_existing=True)
        if restore_respiratory or restore_medications:
            prolog_engine.sync_facts_from_db(db)


def test_b30_two_sessions_same_case_isolate_revelations_and_action_logs() -> None:
    """Dos sesiones simultáneas del mismo caso mantienen revelados y bitácoras completamente aislados."""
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

            sid_a = resp_a.json()["id"]
            sid_b = resp_b.json()["id"]
            created_sessions.extend([sid_a, sid_b])
            assert sid_a != sid_b

            # Revelar en sesión A únicamente ev_fiebre_alta
            act_a = client.post(
                f"/sessions/{sid_a}/actions",
                json={"action_type": "revelar_evidencia", "target_id": "ev_fiebre_alta"},
            )
            assert act_a.status_code == 200, act_a.text
            body_a = act_a.json()
            assert body_a["already_revealed"] is False
            assert body_a["action"]["target_id"] == "ev_fiebre_alta"
            assert body_a["action"]["sequence_order"] == 1

            ev_a_in_resp = _find_action_item(body_a["session"], "ev_fiebre_alta")
            assert ev_a_in_resp["revelado"] is True

            # Verificar GET /sessions/{sid_a} y PostgreSQL session_actions para A
            detail_a = client.get(f"/sessions/{sid_a}")
            assert detail_a.status_code == 200
            detail_a_json = detail_a.json()
            assert _find_action_item(detail_a_json, "ev_fiebre_alta")["revelado"] is True
            assert [entry["target_id"] for entry in detail_a_json["bitacora"]] == ["ev_fiebre_alta"]

            # Verificar GET /sessions/{sid_b} sigue ocultando ev_fiebre_alta y mantiene 0 acciones
            detail_b = client.get(f"/sessions/{sid_b}")
            assert detail_b.status_code == 200
            detail_b_json = detail_b.json()
            ev_a_in_b = _find_action_item(detail_b_json, "ev_fiebre_alta")
            assert ev_a_in_b["revelado"] is False
            for forbidden in ("resultado", "valor_medido", "es_alarma"):
                assert forbidden not in ev_a_in_b
            assert detail_b_json["bitacora"] == []
            assert detail_b_json["actions_count"] == 0

            with SessionLocal() as db:
                rows_a = db.scalars(
                    select(SessionAction)
                    .where(SessionAction.session_id == UUID(sid_a))
                    .order_by(SessionAction.sequence_order.asc())
                ).all()
                rows_b = db.scalars(
                    select(SessionAction)
                    .where(SessionAction.session_id == UUID(sid_b))
                    .order_by(SessionAction.sequence_order.asc())
                ).all()
                assert [r.target_id for r in rows_a] == ["ev_fiebre_alta"]
                assert rows_b == []

            # Revelar evidencia distinta en B y comprobar independencia mutua en API y BD
            act_b = client.post(
                f"/sessions/{sid_b}/actions",
                json={"action_type": "revelar_evidencia", "target_id": "ev_dolor_retroocular"},
            )
            assert act_b.status_code == 200, act_b.text
            assert act_b.json()["action"]["sequence_order"] == 1

            final_a = client.get(f"/sessions/{sid_a}").json()
            final_b = client.get(f"/sessions/{sid_b}").json()
            assert _find_action_item(final_a, "ev_dolor_retroocular")["revelado"] is False
            assert _find_action_item(final_b, "ev_fiebre_alta")["revelado"] is False
            assert [e["target_id"] for e in final_a["bitacora"]] == ["ev_fiebre_alta"]
            assert [e["target_id"] for e in final_b["bitacora"]] == ["ev_dolor_retroocular"]

            with SessionLocal() as db:
                targets_a = [
                    r.target_id
                    for r in db.scalars(
                        select(SessionAction).where(SessionAction.session_id == UUID(sid_a))
                    ).all()
                ]
                targets_b = [
                    r.target_id
                    for r in db.scalars(
                        select(SessionAction).where(SessionAction.session_id == UUID(sid_b))
                    ).all()
                ]
                assert targets_a == ["ev_fiebre_alta"]
                assert targets_b == ["ev_dolor_retroocular"]
    finally:
        _cleanup_b30(created_sessions)


def test_b30_admin_edit_persists_and_invalid_edit_leaves_no_partial_changes(
    monkeypatch,
) -> None:
    """Edición válida de caso/medicamento persiste en API y PostgreSQL; edición 422 no deja cambios parciales."""
    monkeypatch.setattr(settings, "admin_api_token", ADMIN_TEST_TOKEN)

    try:
        with TestClient(main.app) as client:
            # 1) Edición válida de caso en /admin/cases/caso_respiratorio_01
            case_detail = client.get(
                "/admin/cases/caso_respiratorio_01", headers=_auth_headers()
            ).json()
            valid_case_payload = deepcopy(case_detail)
            updated_title = "Cuadro respiratorio agudo validado en pruebas B30"
            valid_case_payload["case"]["titulo"] = updated_title

            case_put_ok = client.put(
                "/admin/cases/caso_respiratorio_01",
                headers=_auth_headers(),
                json=valid_case_payload,
            )
            assert case_put_ok.status_code == 200, case_put_ok.text
            assert case_put_ok.json()["case"]["titulo"] == updated_title

            # 2) Edición válida de medicamento en /admin/medications/med_acetaminofen_500_tab
            med_detail = client.get(
                "/admin/medications/med_acetaminofen_500_tab", headers=_auth_headers()
            ).json()
            valid_med_payload = deepcopy(med_detail)
            valid_med_payload.pop("prolog_facts", None)
            updated_med_name = "Acetaminofén 500 mg (edición validada B30)"
            valid_med_payload["nombre_comercial_o_generico"] = updated_med_name

            med_put_ok = client.put(
                "/admin/medications/med_acetaminofen_500_tab",
                headers=_auth_headers(),
                json=valid_med_payload,
            )
            assert med_put_ok.status_code == 200, med_put_ok.text
            assert med_put_ok.json()["nombre_comercial_o_generico"] == updated_med_name

            with SessionLocal() as db:
                db_case = db.get(Case, "caso_respiratorio_01")
                db_med = db.get(Medication, "med_acetaminofen_500_tab")
                assert db_case is not None and db_case.titulo == updated_title
                assert db_med is not None and db_med.nombre_comercial_o_generico == updated_med_name

            # 3) Edición inválida de caso (mezcla cambio válido en titulo + dia_inicio = -1) -> 422 y 0 cambios parciales
            invalid_case_payload = deepcopy(valid_case_payload)
            invalid_case_payload["case"]["titulo"] = "Título parcial que no debe guardarse"
            invalid_case_payload["evidences"][0]["dia_inicio"] = -1

            case_put_err = client.put(
                "/admin/cases/caso_respiratorio_01",
                headers=_auth_headers(),
                json=invalid_case_payload,
            )
            assert case_put_err.status_code == 422, case_put_err.text
            err_case_body = case_put_err.json()
            assert "errors" in err_case_body and len(err_case_body["errors"]) >= 1

            # 4) Edición inválida de medicamento (mezcla nombre válido + edad_min > edad_max) -> 422 y 0 cambios parciales
            invalid_med_payload = deepcopy(valid_med_payload)
            invalid_med_payload["nombre_comercial_o_generico"] = "Nombre parcial no guardado"
            invalid_med_payload["edad_min_anios"] = 30
            invalid_med_payload["edad_max_anios"] = 12

            med_put_err = client.put(
                "/admin/medications/med_acetaminofen_500_tab",
                headers=_auth_headers(),
                json=invalid_med_payload,
            )
            assert med_put_err.status_code == 422, med_put_err.text
            err_med_body = med_put_err.json()
            assert any(item["field"] == "edad_max_anios" for item in err_med_body["errors"])

            with SessionLocal() as db:
                db_case_after = db.get(Case, "caso_respiratorio_01")
                db_med_after = db.get(Medication, "med_acetaminofen_500_tab")
                assert db_case_after is not None and db_case_after.titulo == updated_title
                assert (
                    db_med_after is not None
                    and db_med_after.nombre_comercial_o_generico == updated_med_name
                )
    finally:
        _cleanup_b30([], restore_respiratory=True, restore_medications=True)


def test_b30_full_consultation_flow_finish_and_reconsult_persisted_report() -> None:
    """Flujo completo apertura -> revelado -> bitácora -> cierre -> reconsulta y errores 409/404."""
    created_sessions: list[str] = []
    steps = (
        ("revelar_evidencia", "ev_fiebre_alta"),
        ("revelar_evidencia", "ev_dolor_retroocular"),
        ("revelar_evidencia", "ev_mialgias_artralgias"),
        ("revelar_antecedente", "ant_viaje_zona_endemica"),
        ("revelar_evidencia", "ev_ns1_dengue"),
        ("revelar_evidencia", "ev_dolor_abdominal_intenso"),
    )

    try:
        with TestClient(main.app) as client:
            # 1) Apertura
            create_resp = client.post(
                "/sessions",
                json={"case_id": "caso_fiebre_01", "difficulty": "normal"},
            )
            assert create_resp.status_code == 201, create_resp.text
            sid = create_resp.json()["id"]
            created_sessions.append(sid)

            # Informe antes de cerrar -> 409 Conflict
            early_report = client.get(f"/sessions/{sid}/report")
            assert early_report.status_code == 409

            # 2) Revelado progresivo + persistencia de bitácora en API y PostgreSQL
            for expected_seq, (action_type, target_id) in enumerate(steps, start=1):
                act_resp = client.post(
                    f"/sessions/{sid}/actions",
                    json={"action_type": action_type, "target_id": target_id},
                )
                assert act_resp.status_code == 200, act_resp.text
                assert act_resp.json()["action"]["sequence_order"] == expected_seq

            with SessionLocal() as db:
                db_actions = db.scalars(
                    select(SessionAction)
                    .where(SessionAction.session_id == UUID(sid))
                    .order_by(SessionAction.sequence_order.asc())
                ).all()
                assert [a.sequence_order for a in db_actions] == [1, 2, 3, 4, 5, 6]
                assert [a.target_id for a in db_actions] == [target for _, target in steps]

            # 3) Cierre e informe final persistido en session_reports
            finish_resp = client.post(
                f"/sessions/{sid}/finish",
                json={
                    "user_diagnosis": "dengue",
                    "clinical_notes": "Flujo completo automatizado B30 con alarma abdominal.",
                },
            )
            assert finish_resp.status_code == 200, finish_resp.text
            finish_body = finish_resp.json()
            assert finish_body["already_closed"] is False
            report_from_finish = finish_body["report"]
            assert report_from_finish["session_id"] == sid
            assert report_from_finish["status"] == "closed"
            assert report_from_finish["user_diagnosis"] == "dengue"
            assert report_from_finish["engine_diagnosis"] == "dengue"
            assert report_from_finish["outcome"] == "acierto"
            assert report_from_finish["referral_required"] is True
            assert len(report_from_finish["bitacora"]) == 6

            with SessionLocal() as db:
                db_session = db.get(Session, UUID(sid))
                db_report = db.scalar(
                    select(SessionReport).where(SessionReport.session_id == UUID(sid))
                )
                assert db_session is not None and db_session.status == "closed"
                assert db_report is not None
                assert db_report.user_diagnosis == "dengue"
                assert db_report.engine_diagnosis == "dengue"
                assert db_report.outcome == "acierto"
                assert db_report.referral_required is True

            # 4) Reconsulta reiterada del informe -> idéntico y consistente entre API y BD
            reconsult_1 = client.get(f"/sessions/{sid}/report")
            reconsult_2 = client.get(f"/sessions/{sid}/report")
            assert reconsult_1.status_code == 200
            assert reconsult_2.status_code == 200
            assert reconsult_1.json() == report_from_finish
            assert reconsult_2.json() == report_from_finish

            # 5) Nueva acción tras cierre -> 409 Conflict; sesión inexistente -> 404 Not Found
            post_close_action = client.post(
                f"/sessions/{sid}/actions",
                json={"action_type": "revelar_evidencia", "target_id": "ev_tos_seca"},
            )
            assert post_close_action.status_code == 409

            with SessionLocal() as db:
                count_after = db.scalars(
                    select(SessionAction).where(SessionAction.session_id == UUID(sid))
                ).all()
                assert len(count_after) == 6

            missing_report = client.get(f"/sessions/{uuid4()}/report")
            assert missing_report.status_code == 404
    finally:
        _cleanup_b30(created_sessions)
