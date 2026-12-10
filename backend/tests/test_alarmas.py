"""Alarmas, referencia y complicaciones expuestas por el motor Prolog (#24)."""

import json
from pathlib import Path
from uuid import UUID

import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.db import SessionLocal
from app.main import app
from app.models import Session as SessionModel
from app.services.prolog_engine import RevealedEvidence, prolog_engine

CASE_IDS = ["caso_fiebre_01", "caso_digestivo_01", "caso_respiratorio_01"]


def _case_json(case_id: str) -> dict:
    path = Path(settings.seed_data_dir) / f"{case_id}.json"
    return json.loads(path.read_text(encoding="utf-8"))


def test_alarma_revelada_devuelve_referencia_regla_y_complicaciones() -> None:
    result = prolog_engine.evaluar_alarmas(
        "caso_digestivo_01",
        "ses_alarma",
        [
            RevealedEvidence("ev_vomitos_repetidos", "positivo", 1),
            RevealedEvidence("ev_deshidratacion_alarma", "positivo", 1),
        ],
    )
    assert result == {
        "requiere_referencia": True,
        "alarmas": [
            {
                "evidencia_id": "ev_deshidratacion_alarma",
                "regla_id": "r_alarm_intox_deshidratacion",
            }
        ],
        "complicaciones": [
            {
                "complicacion_id": "desequilibrio_electrolitico",
                "candidata_id": "intoxicacion_alimentaria",
                "regla_id": "r_alarm_intox_deshidratacion",
            },
            {
                "complicacion_id": "deshidratacion_moderada_grave",
                "candidata_id": "intoxicacion_alimentaria",
                "regla_id": "r_alarm_intox_deshidratacion",
            },
        ],
    }


@pytest.mark.parametrize(
    "evidencias",
    [
        [],
        [("ev_vomitos_repetidos", "positivo")],
        [("ev_deshidratacion_alarma", "inconcluso")],
        [("ev_deshidratacion_alarma", "negativo")],
    ],
)
def test_sin_alarma_positiva_no_hay_referencia(evidencias) -> None:
    result = prolog_engine.evaluar_alarmas("caso_digestivo_01", "ses_sin", evidencias)
    assert result == {"requiere_referencia": False, "alarmas": [], "complicaciones": []}


@pytest.mark.parametrize("case_id", CASE_IDS)
def test_reglas_de_alarma_del_json_coinciden_con_prolog(case_id: str) -> None:
    data = _case_json(case_id)
    evidencias = [(ev["id"], ev["resultado"]) for ev in data["evidences"]]
    rules = data.get("rules") or data.get("rules_metadata") or []
    alarm_rule_ids = sorted(r["regla_id"] for r in rules if r["tipo"] == "alarma")
    alarm_evidence_ids = sorted(ev["id"] for ev in data["evidences"] if ev["es_alarma"])

    result = prolog_engine.evaluar_alarmas(case_id, "ses_json", evidencias)

    assert result["requiere_referencia"] is True
    assert sorted(a["regla_id"] for a in result["alarmas"]) == alarm_rule_ids
    assert sorted(a["evidencia_id"] for a in result["alarmas"]) == alarm_evidence_ids
    candidates = {c["id"]: c["complicaciones_asociadas"] for c in data["candidates"]}
    for comp in result["complicaciones"]:
        assert comp["complicacion_id"] in candidates[comp["candidata_id"]]


def test_valor_de_evidencia_invalido_se_rechaza() -> None:
    with pytest.raises(ValueError):
        prolog_engine.evaluar_alarmas(
            "caso_digestivo_01", "ses_x", [("ev_deshidratacion_alarma", "grave")]
        )


def test_sesion_muestra_la_alarma_al_revelarla_y_el_informe_la_conserva() -> None:
    expected_alarm = {
        "evidencia_id": "ev_deshidratacion_alarma",
        "regla_id": "r_alarm_intox_deshidratacion",
    }
    session_id = None
    try:
        with TestClient(app) as client:
            created = client.post(
                "/sessions", json={"case_id": "caso_digestivo_01", "difficulty": "normal"}
            )
            assert created.status_code == 201
            session_id = created.json()["id"]

            vomitos = client.post(
                f"/sessions/{session_id}/actions",
                json={"action_type": "revelar_evidencia", "target_id": "ev_vomitos_repetidos"},
            ).json()["session"]
            assert vomitos["requiere_referencia"] is False
            assert vomitos["alarmas"] == []
            assert vomitos["complicaciones"] == []

            alarma = client.post(
                f"/sessions/{session_id}/actions",
                json={"action_type": "revelar_evidencia", "target_id": "ev_deshidratacion_alarma"},
            ).json()["session"]
            assert alarma["requiere_referencia"] is True
            assert alarma["alarmas"] == [expected_alarm]
            assert {c["complicacion_id"] for c in alarma["complicaciones"]} == {
                "deshidratacion_moderada_grave",
                "desequilibrio_electrolitico",
            }

            finished = client.post(
                f"/sessions/{session_id}/finish",
                json={"user_diagnosis": "intoxicacion_alimentaria"},
            )
            assert finished.status_code == 200
            report = finished.json()["report"]
            assert report["referral_required"] is True
            assert report["alarmas"] == [expected_alarm]
            assert len(report["complicaciones"]) == 2
            assert "r_alarm_intox_deshidratacion" in report["activated_rules"]

            stored = client.get(f"/sessions/{session_id}/report").json()
            assert stored["alarmas"] == report["alarmas"]
            assert stored["complicaciones"] == report["complicaciones"]
    finally:
        if session_id is not None:
            with SessionLocal() as db:
                row = db.get(SessionModel, UUID(session_id))
                if row is not None:
                    db.delete(row)
                db.commit()
