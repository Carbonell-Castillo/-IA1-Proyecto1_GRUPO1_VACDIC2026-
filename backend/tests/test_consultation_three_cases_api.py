"""Pruebas de API para los 3 casos clínicos: diagnóstico probable, ranking, exclusiones, línea temporal y aislamiento (#25)."""

from uuid import UUID

from fastapi.testclient import TestClient

from app.db import SessionLocal
from app.main import app
from app.models import Session


def _cleanup(session_ids: list[str]) -> None:
    with SessionLocal() as db:
        for sid in session_ids:
            row = db.get(Session, UUID(sid))
            if row is not None:
                db.delete(row)
        db.commit()


def _reveal(client: TestClient, session_id: str, action_type: str, target_id: str) -> dict:
    resp = client.post(
        f"/sessions/{session_id}/actions",
        json={
            "action_type": action_type,
            "target_id": target_id,
            "idempotency_key": f"test-25:{session_id}:{action_type}:{target_id}",
        },
    )
    assert resp.status_code == 200, resp.text
    return resp.json()["session"]


def test_three_cases_available_and_initial_sessions_isolated() -> None:
    """GET /cases expone los 3 casos y las sesiones recién abiertas no filtran hallazgos ni línea temporal."""
    created_ids: list[str] = []
    try:
        with TestClient(app) as client:
            cases_resp = client.get("/cases")
            assert cases_resp.status_code == 200
            case_ids = {item["id"] for item in cases_resp.json()["items"]}
            assert {"caso_fiebre_01", "caso_respiratorio_01", "caso_digestivo_01"}.issubset(
                case_ids
            )

            for cid in ("caso_fiebre_01", "caso_respiratorio_01", "caso_digestivo_01"):
                sess_resp = client.post(
                    "/sessions",
                    json={"case_id": cid, "difficulty": "normal"},
                )
                assert sess_resp.status_code == 201, sess_resp.text
                sess = sess_resp.json()
                created_ids.append(sess["id"])

                assert sess["linea_temporal"] == []
                assert sess["contradicciones"] == []
                assert sess["alarmas"] == []
                assert sess["requiere_referencia"] is False

                diag = sess["diagnostico_prolog"]
                assert diag is not None
                assert diag["diagnostico_probable"] == "ninguno"
                assert diag["estado_diagnostico"] == "evidencia_insuficiente"
                assert diag["nivel_probabilidad"] == "indeterminado"
                assert len(diag["ranking_candidatas"]) == 4

                for cat in ("sintoma", "signo", "prueba", "antecedente", "declaracion"):
                    for entry in sess["acciones_disponibles"][cat]:
                        assert entry["revelado"] is False
    finally:
        _cleanup(created_ids)


def test_caso_fiebre_progressive_diagnosis_contradictions_hints_alarms_timeline() -> None:
    """Flujo completo de caso_fiebre_01 con diagnóstico probable, exclusiones, pista, contradicción y alarma."""
    created_ids: list[str] = []
    try:
        with TestClient(app) as client:
            sess_a = client.post(
                "/sessions",
                json={"case_id": "caso_fiebre_01", "difficulty": "facil"},
            ).json()
            sess_b = client.post(
                "/sessions",
                json={"case_id": "caso_fiebre_01", "difficulty": "facil"},
            ).json()
            sid_a = sess_a["id"]
            sid_b = sess_b["id"]
            created_ids.extend([sid_a, sid_b])

            hint_resp = client.post(f"/sessions/{sid_a}/hint")
            assert hint_resp.status_code == 200
            hint = hint_resp.json()
            assert hint["tipo_pista"] in ("orientacion", "accion_sugerida")
            assert hint["regla_id"]

            _reveal(client, sid_a, "revelar_evidencia", "ev_fiebre_alta")
            _reveal(client, sid_a, "revelar_evidencia", "ev_dolor_retroocular")
            _reveal(client, sid_a, "revelar_evidencia", "ev_mialgias_artralgias")
            _reveal(client, sid_a, "revelar_antecedente", "ant_viaje_zona_endemica")
            _reveal(client, sid_a, "revelar_evidencia", "ev_ns1_dengue")
            _reveal(client, sid_a, "revelar_evidencia", "ev_prueba_rapida_covid")
            _reveal(client, sid_a, "revelar_evidencia", "ev_radt_estreptococo")
            _reveal(client, sid_a, "revelar_declaracion", "dec_prueba_previa_negativa")
            final_a = _reveal(
                client, sid_a, "revelar_evidencia", "ev_dolor_abdominal_intenso"
            )

            diag = final_a["diagnostico_prolog"]
            assert diag["diagnostico_probable"] == "dengue"
            assert diag["estado_diagnostico"] == "confirmado_probable"
            assert diag["nivel_probabilidad"] == "alto"
            assert diag["ranking_candidatas"][0]["id"] == "dengue"
            assert diag["ranking_candidatas"][0]["puntaje_academico"] >= 80

            by_cand = {row["id"]: row for row in final_a["evaluacion_prolog"]}
            assert by_cand["dengue"]["estado"] == "compatible"
            assert by_cand["dengue"]["nivel_probabilidad"] == "alto"
            assert by_cand["covid_19"]["estado"] == "descartada"
            assert by_cand["faringitis_bacteriana"]["estado"] == "descartada"
            assert by_cand["faringitis_bacteriana"]["motivos_descarte"]

            assert any(
                c["tipo"] == "declaracion_vs_evidencia" for c in final_a["contradicciones"]
            )
            assert final_a["requiere_referencia"] is True
            assert any(
                a["evidencia_id"] == "ev_dolor_abdominal_intenso"
                for a in final_a["alarmas"]
            )

            timeline = final_a["linea_temporal"]
            assert len(timeline) == 8
            dated = [ev["dia"] for ev in timeline if ev["dia"] is not None]
            assert dated == sorted(dated)
            revealed_ids_set = {
                item["id"]
                for cat in ("sintoma", "signo", "prueba", "declaracion")
                for item in final_a["acciones_disponibles"][cat]
                if item["revelado"] is True
            }
            assert {ev["id"] for ev in timeline} == revealed_ids_set

            fresh_b = client.get(f"/sessions/{sid_b}").json()
            assert fresh_b["linea_temporal"] == []
            assert fresh_b["contradicciones"] == []
            assert fresh_b["alarmas"] == []
            assert fresh_b["diagnostico_prolog"]["diagnostico_probable"] == "ninguno"
    finally:
        _cleanup(created_ids)


def test_caso_respiratorio_progressive_flow_diagnosis_timeline_and_alarm() -> None:
    """Flujo de caso_respiratorio_01: empate/confirmación hacia sinusitis, contradicción y alarma."""
    created_ids: list[str] = []
    try:
        with TestClient(app) as client:
            sess = client.post(
                "/sessions",
                json={"case_id": "caso_respiratorio_01", "difficulty": "normal"},
            ).json()
            sid = sess["id"]
            created_ids.append(sid)

            _reveal(client, sid, "revelar_evidencia", "ev_congestion_nasal")
            _reveal(client, sid, "revelar_evidencia", "ev_rinorrea_purulenta")
            _reveal(client, sid, "revelar_evidencia", "ev_dolor_facial_maxilar")
            _reveal(client, sid, "revelar_evidencia", "ev_fiebre_moderada")
            _reveal(client, sid, "revelar_evidencia", "ev_empeoramiento_tras_mejoria")
            _reveal(client, sid, "revelar_evidencia", "ev_endoscopia_transiluminacion_sinusal")
            _reveal(client, sid, "revelar_antecedente", "ant_infeccion_viral_previa")
            _reveal(client, sid, "revelar_declaracion", "dec_niega_fiebre_reciente")
            _reveal(client, sid, "revelar_declaracion", "dec_familiar_confirma_fiebre")
            updated = _reveal(
                client, sid, "revelar_evidencia", "ev_edema_periorbitario_alarma"
            )

            diag = updated["diagnostico_prolog"]
            assert diag["diagnostico_probable"] == "sinusitis"
            assert diag["estado_diagnostico"] == "confirmado_probable"
            assert diag["nivel_probabilidad"] == "alto"
            assert diag["ranking_candidatas"][0]["id"] == "sinusitis"

            assert len(updated["contradicciones"]) >= 1
            assert updated["requiere_referencia"] is True
            assert any(
                a["evidencia_id"] == "ev_edema_periorbitario_alarma"
                for a in updated["alarmas"]
            )

            timeline = updated["linea_temporal"]
            assert len(timeline) == 9
            assert [ev["dia"] for ev in timeline if ev["dia"] is not None] == sorted(
                [ev["dia"] for ev in timeline if ev["dia"] is not None]
            )
    finally:
        _cleanup(created_ids)


def test_caso_digestivo_progressive_exclusions_and_diagnosis() -> None:
    """Flujo de caso_digestivo_01: solapamiento inicial, exclusiones por laboratorio, alarma y contradicción."""
    created_ids: list[str] = []
    try:
        with TestClient(app) as client:
            sess = client.post(
                "/sessions",
                json={"case_id": "caso_digestivo_01", "difficulty": "dificil"},
            ).json()
            sid = sess["id"]
            created_ids.append(sid)

            _reveal(client, sid, "revelar_evidencia", "ev_nauseas_intensas")
            _reveal(client, sid, "revelar_evidencia", "ev_vomitos_repetidos")
            _reveal(client, sid, "revelar_evidencia", "ev_colico_abdominal")
            _reveal(client, sid, "revelar_evidencia", "ev_diarrea_acuosa")
            mid = _reveal(
                client, sid, "revelar_antecedente", "ant_ingesta_alimento_riesgo"
            )
            mid_by_cand = {row["id"]: row for row in mid["evaluacion_prolog"]}
            assert mid_by_cand["intoxicacion_alimentaria"]["estado"] == "compatible"
            assert mid_by_cand["gastroenteritis_viral"]["estado"] == "compatible"
            assert mid["diagnostico_prolog"]["diagnostico_probable"] == "intoxicacion_alimentaria"
            assert mid["diagnostico_prolog"]["nivel_probabilidad"] == "medio"

            _reveal(client, sid, "revelar_evidencia", "ev_inicio_subito_postprandial")
            _reveal(client, sid, "revelar_antecedente", "ant_comensales_afectados")
            _reveal(client, sid, "revelar_evidencia", "ev_panel_viral_gastrointestinal")
            _reveal(client, sid, "revelar_evidencia", "ev_antigeno_entamoeba_heces")
            _reveal(client, sid, "revelar_declaracion", "dec_niega_vomitos")
            _reveal(client, sid, "revelar_declaracion", "dec_familiar_confirma_vomitos")
            final = _reveal(
                client, sid, "revelar_evidencia", "ev_deshidratacion_alarma"
            )

            diag = final["diagnostico_prolog"]
            assert diag["diagnostico_probable"] == "intoxicacion_alimentaria"
            assert diag["estado_diagnostico"] == "confirmado_probable"
            assert diag["nivel_probabilidad"] == "alto"
            assert diag["ranking_candidatas"][0]["id"] == "intoxicacion_alimentaria"

            by_cand = {row["id"]: row for row in final["evaluacion_prolog"]}
            assert by_cand["intoxicacion_alimentaria"]["estado"] == "compatible"
            assert by_cand["gastroenteritis_viral"]["estado"] == "descartada"
            assert by_cand["amebiasis"]["estado"] == "descartada"
            assert by_cand["gastroenteritis_viral"]["motivos_descarte"]
            assert by_cand["amebiasis"]["motivos_descarte"]

            assert len(final["contradicciones"]) >= 1
            assert final["requiere_referencia"] is True
            assert any(
                a["evidencia_id"] == "ev_deshidratacion_alarma"
                for a in final["alarmas"]
            )
            assert len(final["linea_temporal"]) == 10
    finally:
        _cleanup(created_ids)
