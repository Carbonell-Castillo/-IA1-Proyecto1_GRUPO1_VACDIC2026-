"""Pruebas de carga semilla, hechos Prolog y evaluación progresiva para caso_respiratorio_01 (#16)."""

from decimal import Decimal
from pathlib import Path

from sqlalchemy import select

from app.config import settings
from app.db import SessionLocal
from app.models import (
    Candidate,
    Evidence,
    Patient,
    RiskFactor,
    Statement,
)
from app.services.case_loader import load_case_file, seed_default_cases
from app.services.prolog_engine import (
    RevealedAntecedent,
    RevealedEvidence,
    prolog_engine,
)
from app.services.prolog_facts import render_knowledge_base_from_db

RESPIRATORY_JSON_PATH = (
    Path(settings.seed_data_dir) / "caso_respiratorio_01.json"
)


def test_seed_caso_respiratorio_counts_and_idempotency() -> None:
    """Carga caso_respiratorio_01.json con conteos B09 e idempotencia sin afectar caso_fiebre_01."""
    assert RESPIRATORY_JSON_PATH.is_file(), f"Falta {RESPIRATORY_JSON_PATH}"

    db = SessionLocal()
    try:
        loaded = load_case_file(db, RESPIRATORY_JSON_PATH)
        assert loaded.id == "caso_respiratorio_01"

        seeded_ids = seed_default_cases(db)
        assert "caso_respiratorio_01" in seeded_ids
        assert "caso_fiebre_01" in seeded_ids

        patient = db.scalar(
            select(Patient).where(Patient.case_id == "caso_respiratorio_01")
        )
        assert patient is not None
        assert patient.edad_anios == Decimal("34.00")
        assert patient.peso_kg == Decimal("64.00")
        assert patient.sexo == "femenino"
        assert patient.embarazo == "negativo"
        assert any(
            a["id"] == "penicilina" and a["estado"] == "positivo"
            for a in patient.alergias
        )
        assert any(
            m["id"] == "losartan" and m["estado"] == "positivo"
            for m in patient.medicamentos_actuales
        )

        candidates = db.scalars(
            select(Candidate).where(Candidate.case_id == "caso_respiratorio_01")
        ).all()
        evidences = db.scalars(
            select(Evidence).where(Evidence.case_id == "caso_respiratorio_01")
        ).all()
        risk_factors = db.scalars(
            select(RiskFactor).where(
                RiskFactor.case_id == "caso_respiratorio_01"
            )
        ).all()
        statements = db.scalars(
            select(Statement).where(Statement.case_id == "caso_respiratorio_01")
        ).all()

        assert len(candidates) == 4
        assert {c.id for c in candidates} == {
            "sinusitis",
            "resfriado_comun",
            "rinitis_alergica",
            "bronquitis",
        }
        assert len(evidences) == 15
        assert sum(1 for ev in evidences if ev.es_alarma) == 1
        assert len(risk_factors) == 6
        assert len(statements) == 6
    finally:
        db.close()


def test_respiratory_prolog_sync_and_progressive_evaluation() -> None:
    """Sincroniza hechos en SWI-Prolog y valida evaluación progresiva de caso_respiratorio_01."""
    db = SessionLocal()
    try:
        seed_default_cases(db)
        kb_script = render_knowledge_base_from_db(db)
        assert "db_caso(caso_respiratorio_01," in kb_script

        prolog_engine.sync_facts_from_db(db)
        summary = prolog_engine.get_loaded_case_summary("caso_respiratorio_01")
        assert summary is not None
        assert len(summary["candidatas"]) == 4
        assert len(summary["evidencias"]) == 15

        candidates = [
            "sinusitis",
            "resfriado_comun",
            "rinitis_alergica",
            "bronquitis",
        ]

        # Paso 0: sin evidencias reveladas -> evidencia_insuficiente para todas
        step0 = {
            item["candidata_id"]: item
            for item in prolog_engine.evaluar_sesion_candidatas(
                case_id="caso_respiratorio_01",
                session_id="ses_resp_py_0",
                candidate_ids=candidates,
                evidencias_reveladas=[],
                antecedentes_revelados=[],
            )
        }
        assert all(
            step0[c]["estado"] == "evidencia_insuficiente" for c in candidates
        )

        # Paso 2: síntomas cardinales + antecedente -> sinusitis compatible
        step2 = {
            item["candidata_id"]: item
            for item in prolog_engine.evaluar_sesion_candidatas(
                case_id="caso_respiratorio_01",
                session_id="ses_resp_py_2",
                candidate_ids=candidates,
                evidencias_reveladas=[
                    RevealedEvidence("ev_congestion_nasal", "positivo"),
                    RevealedEvidence("ev_rinorrea_purulenta", "positivo"),
                    RevealedEvidence("ev_dolor_facial_maxilar", "positivo"),
                    RevealedEvidence("ev_empeoramiento_tras_mejoria", "positivo"),
                ],
                antecedentes_revelados=[
                    RevealedAntecedent("ant_infeccion_viral_previa", "positivo")
                ],
            )
        }
        assert step2["sinusitis"]["estado"] == "compatible"
        assert "r_comp_sinusitis_clinica" in step2["sinusitis"]["reglas_activadas"]
        assert step2["resfriado_comun"]["estado"] == "compatible"
        assert step2["bronquitis"]["estado"] == "evidencia_insuficiente"

        # Paso 3: pruebas negativas aisladas no fuerzan descarte de ninguna candidata
        step3 = {
            item["candidata_id"]: item
            for item in prolog_engine.evaluar_sesion_candidatas(
                case_id="caso_respiratorio_01",
                session_id="ses_resp_py_3",
                candidate_ids=candidates,
                evidencias_reveladas=[
                    RevealedEvidence("ev_congestion_nasal", "positivo"),
                    RevealedEvidence("ev_rinorrea_purulenta", "positivo"),
                    RevealedEvidence("ev_dolor_facial_maxilar", "positivo"),
                    RevealedEvidence("ev_empeoramiento_tras_mejoria", "positivo"),
                    RevealedEvidence("ev_prueba_rapida_viral_respiratoria", "negativo"),
                    RevealedEvidence("ev_prueba_ige_especifica", "negativo"),
                    RevealedEvidence("ev_radiografia_torax", "negativo"),
                ],
                antecedentes_revelados=[
                    RevealedAntecedent("ant_infeccion_viral_previa", "positivo")
                ],
            )
        }
        assert step3["sinusitis"]["estado"] == "compatible"
        assert step3["resfriado_comun"]["estado"] == "compatible"
        assert step3["rinitis_alergica"]["estado"] == "evidencia_insuficiente"
        assert step3["bronquitis"]["estado"] == "evidencia_insuficiente"
    finally:
        db.close()
