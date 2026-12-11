"""Pruebas de recomendación farmacéutica, diagnóstico final e informe persistido (#29)."""

from datetime import datetime, timezone
from decimal import Decimal
from uuid import UUID, uuid4

from fastapi.testclient import TestClient
import pytest

from app.db import SessionLocal
from app.main import app
from app.models import Session, SessionReport
from app.services.prolog_engine import prolog_engine


def _cleanup(session_ids: list[str]) -> None:
    with SessionLocal() as db:
        for sid in session_ids:
            row = db.get(Session, UUID(sid))
            if row is not None:
                db.delete(row)
        db.commit()


def _reveal(
    client: TestClient,
    session_id: str,
    action_type: str,
    target_id: str,
) -> dict:
    resp = client.post(
        f"/sessions/{session_id}/actions",
        json={"action_type": action_type, "target_id": target_id},
    )
    assert resp.status_code == 200
    return resp.json()["session"]


def test_prolog_engine_recomendar_tratamiento_tres_casos_y_alarma() -> None:
    """recomendar_tratamiento/9 + resumen_recomendacion_informe/5 responden según contrato."""
    from app.services.medication_catalog import load_medication_metadata_map

    with SessionLocal() as db:
        metadata_map = load_medication_metadata_map(db)
        assert len(metadata_map) >= 21
        assert "med_acetaminofen_500_tab" in metadata_map
        assert metadata_map["med_acetaminofen_500_tab"]["dosis_referencia"] is not None

    fiebre = prolog_engine.recomendar_tratamiento(
        case_id="caso_fiebre_01",
        session_id="ses_unit_fiebre",
        diagnostico_id="dengue",
        edad_anios=Decimal("28.00"),
        peso_kg=Decimal("72.00"),
        embarazo="no_aplica",
        alergias_positivas=["penicilina"],
        cronicas_positivas=[],
        medicamentos_actuales=["loratadina"],
        alarmas_activas=[],
    )
    assert fiebre["estado_farmacia"] == "alternativa_recomendada"
    assert fiebre["resumen_codigo"] == "alternativa_con_otro_principio_activo_segura"
    assert any(
        item["medicamento_id"] == "med_acetaminofen_500_tab"
        and item["regla_id"] == "r_farm_rec_segura"
        for item in fiebre["recomendados"]
    )
    assert any(
        item["medicamento_id"] == "med_ibuprofeno_400_tab"
        and item["regla_id"] == "r_farm_desc_aine_dengue"
        for item in fiebre["descartados"]
    )
    assert any(
        item["medicamento_id"] == "med_acetaminofen_500_tab"
        and item["reemplaza_a_medicamento_id"] == "med_ibuprofeno_400_tab"
        for item in fiebre["alternativas"]
    )

    resp = prolog_engine.recomendar_tratamiento(
        case_id="caso_respiratorio_01",
        session_id="ses_unit_resp",
        diagnostico_id="sinusitis",
        edad_anios=34,
        peso_kg=64.0,
        embarazo="negativo",
        alergias_positivas=["penicilina", "amoxicilina"],
        cronicas_positivas=["hipertension_arterial"],
        medicamentos_actuales=["losartan"],
        alarmas_activas=[],
    )
    assert resp["estado_farmacia"] == "alternativa_recomendada"
    assert any(
        item["medicamento_id"] == "med_amoxicilina_500_cap"
        and item["categoria"] == "alergia"
        for item in resp["descartados"]
    )
    assert any(
        item["medicamento_id"] == "med_pseudoefedrina_30_tab"
        and item["categoria"] == "interaccion"
        and item["dato_paciente"] == "losartan"
        for item in resp["descartados"]
    )
    assert any(
        item["medicamento_id"] == "med_doxiciclina_100_cap"
        for item in resp["recomendados"]
    )

    dig_sin_alarma = prolog_engine.recomendar_tratamiento(
        case_id="caso_digestivo_01",
        session_id="ses_unit_dig_ok",
        diagnostico_id="intoxicacion_alimentaria",
        edad_anios=23,
        peso_kg=56.0,
        embarazo="negativo",
        alergias_positivas=["salicilatos"],
        cronicas_positivas=[],
        medicamentos_actuales=["levotiroxina"],
        alarmas_activas=[],
    )
    assert dig_sin_alarma["estado_farmacia"] == "alternativa_recomendada"
    assert any(
        item["medicamento_id"] == "med_ondansetron_4_tab"
        for item in dig_sin_alarma["recomendados"]
    )
    assert any(
        item["medicamento_id"] == "med_subsalicilato_bismuto_262_tab"
        and item["categoria"] == "alergia"
        for item in dig_sin_alarma["descartados"]
    )

    dig_con_alarma = prolog_engine.recomendar_tratamiento(
        case_id="caso_digestivo_01",
        session_id="ses_unit_dig_alarma",
        diagnostico_id="intoxicacion_alimentaria",
        edad_anios=23,
        peso_kg=56.0,
        embarazo="negativo",
        alergias_positivas=["salicilatos"],
        cronicas_positivas=[],
        medicamentos_actuales=["levotiroxina"],
        alarmas_activas=[
            {
                "evidencia_id": "ev_deshidratacion_alarma",
                "regla_id": "r_alarm_intox_deshidratacion",
            }
        ],
    )
    assert dig_con_alarma["estado_farmacia"] == "referencia_prioritaria"
    assert dig_con_alarma["resumen_codigo"] == "referir_a_medico_de_inmediato_por_alarma"
    assert dig_con_alarma["recomendados"] == []
    assert dig_con_alarma["alternativas"] == []
    assert any(
        item["regla_id"] == "r_farm_ref_alarma"
        for item in dig_con_alarma["descartados"]
    )


def test_prolog_engine_recomendar_tratamiento_valida_entradas() -> None:
    """Parámetros inválidos se rechazan antes de construir consultas Prolog."""
    with pytest.raises(ValueError):
        prolog_engine.recomendar_tratamiento(
            case_id="caso_fiebre_01",
            session_id="ses_bad",
            diagnostico_id="dengue",
            edad_anios=-1,
            peso_kg=70,
            embarazo="no_aplica",
            alergias_positivas=[],
            cronicas_positivas=[],
            medicamentos_actuales=[],
            alarmas_activas=[],
        )

    with pytest.raises(ValueError):
        prolog_engine.recomendar_tratamiento(
            case_id="caso_fiebre_01",
            session_id="ses_bad",
            diagnostico_id="dengue",
            edad_anios=28,
            peso_kg=0,
            embarazo="no_aplica",
            alergias_positivas=[],
            cronicas_positivas=[],
            medicamentos_actuales=[],
            alarmas_activas=[],
        )

    with pytest.raises(ValueError):
        prolog_engine.recomendar_tratamiento(
            case_id="caso_fiebre_01",
            session_id="ses_bad",
            diagnostico_id="dengue",
            edad_anios=28,
            peso_kg=70,
            embarazo="invalido",
            alergias_positivas=[],
            cronicas_positivas=[],
            medicamentos_actuales=[],
            alarmas_activas=[],
        )

    with pytest.raises(ValueError):
        prolog_engine.recomendar_tratamiento(
            case_id="caso_fiebre_01",
            session_id="ses_bad",
            diagnostico_id="dengue; halt",
            edad_anios=28,
            peso_kg=70,
            embarazo="no_aplica",
            alergias_positivas=[],
            cronicas_positivas=[],
            medicamentos_actuales=[],
            alarmas_activas=[],
        )


def test_finish_and_report_persist_pharmacy_diagnosis_and_contradictions_all_cases(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Cierre en fiebre, respiratorio y digestivo persiste farmacia y GET /report no re-ejecuta Prolog."""
    created_ids: list[str] = []
    try:
        with TestClient(app) as client:
            # 1) caso_fiebre_01 sin alarma: alternativa_recomendada con acetaminofén y descarte de AINEs
            fiebre_sess = client.post(
                "/sessions",
                json={"case_id": "caso_fiebre_01", "difficulty": "normal"},
            ).json()
            fiebre_sid = fiebre_sess["id"]
            created_ids.append(fiebre_sid)

            for act_type, target in (
                ("revelar_evidencia", "ev_fiebre_alta"),
                ("revelar_evidencia", "ev_dolor_retroocular"),
                ("revelar_evidencia", "ev_mialgias_artralgias"),
                ("revelar_antecedente", "ant_viaje_zona_endemica"),
                ("revelar_evidencia", "ev_ns1_dengue"),
            ):
                _reveal(client, fiebre_sid, act_type, target)

            fiebre_finish = client.post(
                f"/sessions/{fiebre_sid}/finish",
                json={
                    "user_diagnosis": "dengue",
                    "clinical_notes": "NS1 positivo sin signos de alarma.",
                },
            )
            assert fiebre_finish.status_code == 200
            fiebre_rep = fiebre_finish.json()["report"]
            assert fiebre_rep["outcome"] == "acierto"
            assert fiebre_rep["referral_required"] is False
            assert fiebre_rep["diagnostico_prolog"]["diagnostico_probable"] == "dengue"
            assert fiebre_rep["farmacia"]["estado_farmacia"] == "alternativa_recomendada"
            assert fiebre_rep["farmacia"]["origen_diagnostico"] == "motor_prolog"
            assert fiebre_rep["farmacia"]["diagnostico_evaluado"] == "dengue"
            assert any(
                item["medicamento_id"] == "med_acetaminofen_500_tab"
                and item["dosis_referencia"] is not None
                and item["nombre"] != "med_acetaminofen_500_tab"
                for item in fiebre_rep["farmacia"]["recomendados"]
            )
            assert any(
                item["medicamento_id"] == "med_ibuprofeno_400_tab"
                and item["regla_id"] == "r_farm_desc_aine_dengue"
                for item in fiebre_rep["farmacia"]["descartados"]
            )
            assert any(
                item["medicamento_id"] == "med_acetaminofen_500_tab"
                and item["reemplaza_a_medicamento_id"] == "med_ibuprofeno_400_tab"
                for item in fiebre_rep["farmacia"]["alternativas"]
            )
            assert len(fiebre_rep["recommended_treatments"]) >= 1
            assert len(fiebre_rep["discarded_medications"]) >= 1
            assert "r_farm_rec_segura" in fiebre_rep["activated_rules"]
            assert "r_farm_desc_aine_dengue" in fiebre_rep["activated_rules"]

            # 2) caso_respiratorio_01 sin alarma: contradicción + alergia penicilina + HTA/losartán
            resp_sess = client.post(
                "/sessions",
                json={"case_id": "caso_respiratorio_01", "difficulty": "normal"},
            ).json()
            resp_sid = resp_sess["id"]
            created_ids.append(resp_sid)

            for act_type, target in (
                ("revelar_evidencia", "ev_congestion_nasal"),
                ("revelar_evidencia", "ev_rinorrea_purulenta"),
                ("revelar_evidencia", "ev_dolor_facial_maxilar"),
                ("revelar_evidencia", "ev_fiebre_moderada"),
                ("revelar_evidencia", "ev_empeoramiento_tras_mejoria"),
                ("revelar_evidencia", "ev_endoscopia_transiluminacion_sinusal"),
                ("revelar_antecedente", "ant_infeccion_viral_previa"),
                ("revelar_declaracion", "dec_niega_fiebre_reciente"),
                ("revelar_declaracion", "dec_familiar_confirma_fiebre"),
            ):
                _reveal(client, resp_sid, act_type, target)

            resp_finish = client.post(
                f"/sessions/{resp_sid}/finish",
                json={"user_diagnosis": "sinusitis"},
            )
            assert resp_finish.status_code == 200
            resp_rep = resp_finish.json()["report"]
            assert resp_rep["diagnostico_prolog"]["diagnostico_probable"] == "sinusitis"
            assert len(resp_rep["contradicciones"]) >= 1
            assert resp_rep["farmacia"]["estado_farmacia"] == "alternativa_recomendada"
            assert any(
                item["medicamento_id"] == "med_amoxicilina_500_cap"
                and item["categoria"] == "alergia"
                for item in resp_rep["farmacia"]["descartados"]
            )
            assert any(
                item["medicamento_id"] == "med_doxiciclina_100_cap"
                for item in resp_rep["farmacia"]["recomendados"]
            )

            # 3) caso_digestivo_01 Q07 SIN alarma -> sales recomendadas + bismuto descartado por salicilatos
            dig_ok_sess = client.post(
                "/sessions",
                json={"case_id": "caso_digestivo_01", "difficulty": "normal"},
            ).json()
            dig_ok_sid = dig_ok_sess["id"]
            created_ids.append(dig_ok_sid)

            for act_type, target in (
                ("revelar_evidencia", "ev_nauseas_intensas"),
                ("revelar_evidencia", "ev_vomitos_repetidos"),
                ("revelar_evidencia", "ev_colico_abdominal"),
                ("revelar_evidencia", "ev_diarrea_acuosa"),
                ("revelar_antecedente", "ant_ingesta_alimento_riesgo"),
                ("revelar_evidencia", "ev_inicio_subito_postprandial"),
                ("revelar_antecedente", "ant_comensales_afectados"),
            ):
                _reveal(client, dig_ok_sid, act_type, target)

            dig_ok_finish = client.post(
                f"/sessions/{dig_ok_sid}/finish",
                json={"user_diagnosis": "intoxicacion_alimentaria"},
            )
            assert dig_ok_finish.status_code == 200
            dig_ok_rep = dig_ok_finish.json()["report"]
            assert dig_ok_rep["referral_required"] is False
            assert dig_ok_rep["farmacia"]["estado_farmacia"] == "alternativa_recomendada"
            assert any(
                item["medicamento_id"] == "med_ondansetron_4_tab"
                for item in dig_ok_rep["farmacia"]["recomendados"]
            )
            assert any(
                item["medicamento_id"] == "med_subsalicilato_bismuto_262_tab"
                and item["dato_paciente"] == "salicilatos"
                for item in dig_ok_rep["farmacia"]["descartados"]
            )

            # 4) caso_digestivo_01 Q07 CON alarma -> referencia_prioritaria sin recomendados
            dig_alarm_sess = client.post(
                "/sessions",
                json={"case_id": "caso_digestivo_01", "difficulty": "dificil"},
            ).json()
            dig_alarm_sid = dig_alarm_sess["id"]
            created_ids.append(dig_alarm_sid)

            for act_type, target in (
                ("revelar_evidencia", "ev_vomitos_repetidos"),
                ("revelar_antecedente", "ant_ingesta_alimento_riesgo"),
                ("revelar_evidencia", "ev_deshidratacion_alarma"),
            ):
                _reveal(client, dig_alarm_sid, act_type, target)

            dig_alarm_finish = client.post(
                f"/sessions/{dig_alarm_sid}/finish",
                json={"user_diagnosis": "intoxicacion_alimentaria"},
            )
            assert dig_alarm_finish.status_code == 200
            dig_alarm_rep = dig_alarm_finish.json()["report"]
            assert dig_alarm_rep["referral_required"] is True
            assert dig_alarm_rep["farmacia"]["estado_farmacia"] == "referencia_prioritaria"
            assert (
                dig_alarm_rep["farmacia"]["resumen_codigo"]
                == "referir_a_medico_de_inmediato_por_alarma"
            )
            assert dig_alarm_rep["farmacia"]["recomendados"] == []
            assert "r_farm_ref_alarma" in dig_alarm_rep["activated_rules"]

            # 5) Re-cierre idempotente devuelve already_closed=True sin recalcular
            duplicate_finish = client.post(
                f"/sessions/{fiebre_sid}/finish",
                json={"user_diagnosis": "influenza"},
            )
            assert duplicate_finish.status_code == 200
            assert duplicate_finish.json()["already_closed"] is True
            assert duplicate_finish.json()["report"]["user_diagnosis"] == "dengue"

            # 6) Inmutabilidad estricta: GET /report y GET /sessions NO deben invocar Prolog
            def _fail_if_prolog_called(*_args, **_kwargs):
                raise AssertionError("No debe llamarse SWI-Prolog al leer informe/historial")

            monkeypatch.setattr(prolog_engine, "recomendar_tratamiento", _fail_if_prolog_called)
            monkeypatch.setattr(prolog_engine, "evaluar_diagnostico", _fail_if_prolog_called)
            monkeypatch.setattr(
                prolog_engine, "evaluar_sesion_candidatas", _fail_if_prolog_called
            )
            monkeypatch.setattr(prolog_engine, "evaluar_alarmas", _fail_if_prolog_called)
            monkeypatch.setattr(
                prolog_engine, "detectar_contradicciones", _fail_if_prolog_called
            )

            for sid, expected_rep in (
                (fiebre_sid, fiebre_rep),
                (resp_sid, resp_rep),
                (dig_ok_sid, dig_ok_rep),
                (dig_alarm_sid, dig_alarm_rep),
            ):
                fetched = client.get(f"/sessions/{sid}/report")
                assert fetched.status_code == 200
                assert fetched.json() == expected_rep

            history_resp = client.get("/sessions")
            assert history_resp.status_code == 200
            history_ids = {item["id"] for item in history_resp.json()["items"]}
            assert set(created_ids).issubset(history_ids)
    finally:
        _cleanup(created_ids)


def test_finish_with_no_revelations_uses_user_diagnosis_and_legacy_report_is_compatible() -> None:
    """Si Prolog aún indica 'ninguno', farmacia evalúa user_diagnosis; reportes previos siguen abriendo."""
    created_ids: list[str] = []
    try:
        with TestClient(app) as client:
            sess = client.post(
                "/sessions",
                json={"case_id": "caso_fiebre_01", "difficulty": "facil"},
            ).json()
            sid = sess["id"]
            created_ids.append(sid)

            finish_resp = client.post(
                f"/sessions/{sid}/finish",
                json={"user_diagnosis": "influenza"},
            )
            assert finish_resp.status_code == 200
            rep = finish_resp.json()["report"]
            assert rep["farmacia"]["origen_diagnostico"] == "propuesta_usuario"
            assert rep["farmacia"]["diagnostico_evaluado"] == "influenza"
            assert rep["farmacia"]["estado_farmacia"] == "recomendado"

            # Simular reporte legado previo a #29 (sin claves diagnostico_prolog/contradicciones/farmacia)
            legacy_sid = uuid4()
            created_ids.append(str(legacy_sid))
            with SessionLocal() as db:
                now = datetime.now(timezone.utc)
                legacy_sess = Session(
                    id=legacy_sid,
                    case_id="caso_fiebre_01",
                    difficulty="normal",
                    hints_limit=3,
                    hints_used=0,
                    status="closed",
                    started_at=now,
                    finished_at=now,
                    duration_seconds=45,
                )
                db.add(legacy_sess)
                db.flush()
                legacy_report = SessionReport(
                    session_id=legacy_sid,
                    user_diagnosis="dengue",
                    engine_diagnosis="dengue",
                    reference_diagnosis="dengue",
                    outcome="acierto",
                    clinical_notes="Registro legado",
                    probability_breakdown={"compatible": ["dengue"]},
                    activated_rules=["r_comp_dengue_ns1"],
                    recommended_treatments=[],
                    discarded_medications=[],
                    closure_snapshot={
                        "case_title": "Fiebre aguda y cefalea retroocular",
                        "motivo_consulta": "Fiebre alta",
                        "user_diagnosis_name": "Dengue",
                        "engine_diagnosis_name": "Dengue",
                        "reference_diagnosis_name": "Dengue",
                        "actions_count": 0,
                        "hints_used": 0,
                        "hints_limit": 3,
                        "difficulty": "normal",
                        "evaluacion_prolog": [],
                        "bitacora": [],
                    },
                    referral_required=False,
                )
                db.add(legacy_report)
                db.commit()

            legacy_resp = client.get(f"/sessions/{legacy_sid}/report")
            assert legacy_resp.status_code == 200
            legacy_body = legacy_resp.json()
            assert legacy_body["farmacia"] is None
            assert legacy_body["diagnostico_prolog"] is None
            assert legacy_body["contradicciones"] == []
            assert legacy_body["user_diagnosis"] == "dengue"
    finally:
        _cleanup(created_ids)
