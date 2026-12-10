"""Carga, hechos Prolog y evaluación progresiva de caso_digestivo_01 (#23)."""

import json
from decimal import Decimal
from pathlib import Path

from sqlalchemy import select

from app.config import settings
from app.db import SessionLocal
from app.models import Candidate, Evidence, Patient, RiskFactor, Statement
from app.services.case_loader import load_case_file, seed_default_cases
from app.services.prolog_engine import (
    RevealedAntecedent,
    RevealedEvidence,
    prolog_engine,
)
from app.services.prolog_facts import render_knowledge_base_from_db

CASE_ID = "caso_digestivo_01"
DIGESTIVE_JSON_PATH = Path(settings.seed_data_dir) / f"{CASE_ID}.json"
CANDIDATES = [
    "intoxicacion_alimentaria",
    "gastroenteritis_viral",
    "amebiasis",
    "gastritis",
]


def _evaluate(session_id: str, evs: list[tuple[str, str]], ants: list[tuple[str, str]]):
    items = prolog_engine.evaluar_sesion_candidatas(
        case_id=CASE_ID,
        session_id=session_id,
        candidate_ids=CANDIDATES,
        evidencias_reveladas=[RevealedEvidence(i, v) for i, v in evs],
        antecedentes_revelados=[RevealedAntecedent(i, v) for i, v in ants],
    )
    return {item["candidata_id"]: item for item in items}


def test_seed_caso_digestivo_counts_and_idempotency() -> None:
    """Carga el JSON con los mínimos de B09 sin afectar los otros casos."""
    assert DIGESTIVE_JSON_PATH.is_file(), f"Falta {DIGESTIVE_JSON_PATH}"

    db = SessionLocal()
    try:
        loaded = load_case_file(db, DIGESTIVE_JSON_PATH)
        assert loaded.id == CASE_ID

        seeded_ids = seed_default_cases(db)
        assert {CASE_ID, "caso_fiebre_01", "caso_respiratorio_01"} <= set(seeded_ids)

        patient = db.scalar(select(Patient).where(Patient.case_id == CASE_ID))
        assert patient is not None
        assert patient.edad_anios == Decimal("23.00")
        assert patient.peso_kg == Decimal("56.00")
        assert any(
            a["id"] == "salicilatos" and a["estado"] == "positivo"
            for a in patient.alergias
        )

        candidates = db.scalars(select(Candidate).where(Candidate.case_id == CASE_ID)).all()
        evidences = db.scalars(select(Evidence).where(Evidence.case_id == CASE_ID)).all()
        risk_factors = db.scalars(select(RiskFactor).where(RiskFactor.case_id == CASE_ID)).all()
        statements = db.scalars(select(Statement).where(Statement.case_id == CASE_ID)).all()

        assert {c.id for c in candidates} == set(CANDIDATES)
        assert len(evidences) == 16
        assert {ev.tipo for ev in evidences} == {"sintoma", "signo", "prueba"}
        assert [ev.id for ev in evidences if ev.es_alarma] == ["ev_deshidratacion_alarma"]
        assert not any(ev.visible_inicio for ev in evidences)
        assert len(risk_factors) == 6
        assert len(statements) == 6
    finally:
        db.close()


def test_json_y_modulo_prolog_usan_los_mismos_ids() -> None:
    """Los IDs del JSON coinciden con los hechos de caso_digestivo.pl."""
    data = json.loads(DIGESTIVE_JSON_PATH.read_text(encoding="utf-8"))
    pl_source = (
        Path(__file__).resolve().parents[1] / "prolog" / "casos" / "caso_digestivo.pl"
    ).read_text(encoding="utf-8")

    for section in ("candidates", "evidences", "risk_factors", "statements"):
        for item in data[section]:
            assert f", {item['id']}," in pl_source, f"{item['id']} no está en Prolog"
    for rule in data["rules"]:
        assert rule["regla_id"] in pl_source


def test_digestive_progressive_evaluation_matches_demo_sequence() -> None:
    """Cada paso de demo_sequence produce los estados esperados en SWI-Prolog."""
    data = json.loads(DIGESTIVE_JSON_PATH.read_text(encoding="utf-8"))
    db = SessionLocal()
    try:
        seed_default_cases(db)
        assert f"db_caso({CASE_ID}," in render_knowledge_base_from_db(db)
        prolog_engine.sync_facts_from_db(db)
        summary = prolog_engine.get_loaded_case_summary(CASE_ID)
        assert summary is not None
        assert len(summary["evidencias"]) == 16

        for step in data["demo_sequence"]:
            result = _evaluate(
                f"ses_dig_py_{step['paso']}",
                [(e["id"], e["valor"]) for e in step["evidencias_reveladas"]],
                [(a["id"], a["valor"]) for a in step["antecedentes_revelados"]],
            )
            estados = {c: result[c]["estado"] for c in CANDIDATES}
            assert estados == step["resultado_esperado"], f"paso {step['paso']}"

        final = _evaluate(
            "ses_dig_py_final",
            [(e["id"], e["valor"]) for e in data["demo_sequence"][-1]["evidencias_reveladas"]],
            [(a["id"], a["valor"]) for a in data["demo_sequence"][-1]["antecedentes_revelados"]],
        )
        assert sorted(final["intoxicacion_alimentaria"]["reglas_activadas"]) == [
            "r_comp_intox_brote",
            "r_comp_intox_clinica",
            "r_comp_intox_inicio_rapido",
        ]
        assert final["gastroenteritis_viral"]["reglas_activadas"] == [
            "r_excl_gastro_viral_panel_neg"
        ]
    finally:
        db.close()


def test_evidencia_oculta_no_aparece_en_la_evaluacion() -> None:
    """Con revelado parcial, ningún ID oculto llega a la respuesta del motor."""
    db = SessionLocal()
    try:
        seed_default_cases(db)
        prolog_engine.sync_facts_from_db(db)
        revealed = {"ev_vomitos_repetidos", "ev_nauseas_intensas"}
        result = _evaluate(
            "ses_dig_py_oculta",
            [(i, "positivo") for i in sorted(revealed)],
            [],
        )
        hidden = {
            ev.id
            for ev in db.scalars(select(Evidence).where(Evidence.case_id == CASE_ID))
        } | {
            rf.id
            for rf in db.scalars(select(RiskFactor).where(RiskFactor.case_id == CASE_ID))
        }
        hidden -= revealed

        for item in result.values():
            assert item["estado"] == "evidencia_insuficiente"
            texto = json.dumps(item, ensure_ascii=False)
            leaked = sorted(h for h in hidden if h in texto)
            assert leaked == [], f"{item['candidata_id']} expone {leaked}"
    finally:
        db.close()
