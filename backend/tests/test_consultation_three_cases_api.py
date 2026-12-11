"""Pruebas de API para los 3 casos clínicos: diagnóstico probable, ranking, exclusiones, línea temporal y aislamiento (#25)."""

from concurrent.futures import ThreadPoolExecutor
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


def test_hint_to_executable_action_and_anti_leak_three_cases() -> None:
    """En los 3 casos, POST /hint sugiere una acción válida sin fugas ejecutable con POST /actions."""
    created_ids: list[str] = []
    unrevealed_markers = {
        "caso_fiebre_01": ("ev_ns1_dengue", "ev_dolor_abdominal_intenso", "92000"),
        "caso_respiratorio_01": (
            "ev_endoscopia_transiluminacion_sinusal",
            "ev_edema_periorbitario_alarma",
            "38.3",
        ),
        "caso_digestivo_01": (
            "ev_inicio_subito_postprandial",
            "ev_deshidratacion_alarma",
            "37.2",
        ),
    }
    try:
        with TestClient(app) as client:
            for cid, forbidden_tokens in unrevealed_markers.items():
                sess = client.post(
                    "/sessions",
                    json={"case_id": cid, "difficulty": "normal"},
                ).json()
                sid = sess["id"]
                created_ids.append(sid)

                hint1 = client.post(f"/sessions/{sid}/hint")
                assert hint1.status_code == 200, hint1.text
                h1 = hint1.json()
                assert h1["tipo_pista"] == "orientacion"
                assert h1["accion_sugerida"] is None

                hint2 = client.post(f"/sessions/{sid}/hint")
                assert hint2.status_code == 200, hint2.text
                h2 = hint2.json()
                assert h2["tipo_pista"] == "accion_sugerida"
                assert h2["accion_sugerida"] is not None
                suggested = h2["accion_sugerida"]

                # Cero fuga de resultados ocultos ni IDs aún no revelados en diagnóstico/evaluación/pista.
                prolog_blob = (
                    str(sess["diagnostico_prolog"])
                    + str(sess["evaluacion_prolog"])
                    + str(h1["mensaje"])
                    + str(h2["mensaje"])
                    + str(suggested["etiqueta_accion"])
                ).lower()
                for token in forbidden_tokens:
                    assert token not in prolog_blob

                revealed_resp = client.post(
                    f"/sessions/{sid}/actions",
                    json={
                        "action_type": suggested["action_type"],
                        "target_id": suggested["target_id"],
                    },
                )
                assert revealed_resp.status_code == 200, revealed_resp.text
                updated_sess = revealed_resp.json()["session"]
                assert updated_sess["actions_count"] == 1
                assert any(
                    item["id"] == suggested["target_id"] and item["revelado"] is True
                    for cat_items in updated_sess["acciones_disponibles"].values()
                    for item in cat_items
                )

                hint3 = client.post(f"/sessions/{sid}/hint")
                assert hint3.status_code == 200
                h3 = hint3.json()
                assert h3["tipo_pista"] == "accion_sugerida"
                assert h3["objetivo_sugerido"] != suggested["target_id"]
    finally:
        _cleanup(created_ids)


def test_linea_temporal_chronological_order_out_of_sequence_without_leaks() -> None:
    """Al revelar hallazgos fuera de orden cronológico, linea_temporal los ordena por día sin filtrar ocultos."""
    created_ids: list[str] = []
    try:
        with TestClient(app) as client:
            sess_f = client.post(
                "/sessions",
                json={"case_id": "caso_fiebre_01", "difficulty": "normal"},
            ).json()
            sid_f = sess_f["id"]
            created_ids.append(sid_f)

            _reveal(client, sid_f, "revelar_evidencia", "ev_ns1_dengue")  # día 3
            _reveal(
                client, sid_f, "revelar_declaracion", "dec_prueba_previa_negativa"
            )  # día 2
            res_f = _reveal(client, sid_f, "revelar_evidencia", "ev_fiebre_alta")  # día 1

            tl_f = res_f["linea_temporal"]
            assert [ev["id"] for ev in tl_f] == [
                "ev_fiebre_alta",
                "dec_prueba_previa_negativa",
                "ev_ns1_dengue",
            ]
            assert [ev["dia"] for ev in tl_f] == [1, 2, 3]
            assert "ev_dolor_retroocular" not in {ev["id"] for ev in tl_f}

            sess_r = client.post(
                "/sessions",
                json={"case_id": "caso_respiratorio_01", "difficulty": "normal"},
            ).json()
            sid_r = sess_r["id"]
            created_ids.append(sid_r)

            _reveal(
                client,
                sid_r,
                "revelar_evidencia",
                "ev_endoscopia_transiluminacion_sinusal",
            )  # día 8
            _reveal(client, sid_r, "revelar_evidencia", "ev_congestion_nasal")  # día 1
            res_r = _reveal(
                client, sid_r, "revelar_evidencia", "ev_fiebre_moderada"
            )  # día 5

            tl_r = res_r["linea_temporal"]
            assert [ev["id"] for ev in tl_r] == [
                "ev_congestion_nasal",
                "ev_fiebre_moderada",
                "ev_endoscopia_transiluminacion_sinusal",
            ]
            assert [ev["dia"] for ev in tl_r] == [1, 5, 8]
    finally:
        _cleanup(created_ids)


def test_concurrent_three_case_sessions_isolated() -> None:
    """Ejecución concurrente en los 3 casos sin contaminación entre sesiones ni en Prolog."""
    created_ids: list[str] = []
    plan = [
        ("caso_fiebre_01", "revelar_evidencia", "ev_fiebre_alta", "dengue"),
        (
            "caso_respiratorio_01",
            "revelar_evidencia",
            "ev_congestion_nasal",
            "sinusitis",
        ),
        (
            "caso_digestivo_01",
            "revelar_evidencia",
            "ev_vomitos_repetidos",
            "intoxicacion_alimentaria",
        ),
    ]
    try:
        sessions_by_case: dict[str, tuple[str, str, str, str]] = {}
        with TestClient(app) as client:
            for cid, action_type, target_id, expected_cand in plan:
                created = client.post(
                    "/sessions",
                    json={"case_id": cid, "difficulty": "normal"},
                )
                assert created.status_code == 201
                sid = created.json()["id"]
                created_ids.append(sid)
                sessions_by_case[cid] = (sid, action_type, target_id, expected_cand)

            def _worker(entry: tuple[str, str, str, str]) -> tuple[str, str, dict, dict]:
                sid, action_type, target_id, expected_cand = entry
                with TestClient(app) as local_client:
                    h_resp = local_client.post(f"/sessions/{sid}/hint")
                    assert h_resp.status_code == 200
                    a_resp = local_client.post(
                        f"/sessions/{sid}/actions",
                        json={
                            "action_type": action_type,
                            "target_id": target_id,
                            "idempotency_key": f"conc:{sid}:{target_id}",
                        },
                    )
                    assert a_resp.status_code == 200
                    s_resp = local_client.get(f"/sessions/{sid}")
                    assert s_resp.status_code == 200
                    return (
                        expected_cand,
                        target_id,
                        a_resp.json()["session"],
                        s_resp.json(),
                    )

            tasks = list(sessions_by_case.values()) * 3
            with ThreadPoolExecutor(max_workers=6) as pool:
                outputs = list(pool.map(_worker, tasks))

            for expected_cand, target_id, action_sess, detail_sess in outputs:
                cand_ids = {c["id"] for c in detail_sess["evaluacion_prolog"]}
                assert expected_cand in cand_ids
                assert [ev["id"] for ev in action_sess["linea_temporal"]] == [target_id]
                assert detail_sess["actions_count"] == 1
    finally:
        _cleanup(created_ids)
