"""Pruebas de carga semilla JSON -> PostgreSQL y traducción/carga en SWI-Prolog."""

from copy import deepcopy
from decimal import Decimal
import json
from pathlib import Path

from pydantic import ValidationError
from pyswip.prolog import PrologError
import pytest
from sqlalchemy import select

from app.config import settings
from app.db import SessionLocal
from app.models import (
    Candidate,
    Case,
    Evidence,
    Patient,
    RiskFactor,
    Statement,
)
from app.services.case_loader import (
    load_case_dict,
    load_case_file,
    seed_default_cases,
)
from app.services.prolog_engine import prolog_engine
from app.services.prolog_facts import (
    normalize_atom,
    prolog_quote,
    render_knowledge_base_from_db,
)

FEVER_JSON_PATH = Path(settings.seed_data_dir) / "caso_fiebre_01.json"


def test_seed_caso_fiebre_counts_and_idempotency() -> None:
    """Carga caso_fiebre_01.json dos veces verificando conteos exactos e idempotencia."""
    assert FEVER_JSON_PATH.is_file(), f"Falta {FEVER_JSON_PATH}"

    db = SessionLocal()
    try:
        loaded_first = load_case_file(db, FEVER_JSON_PATH)
        assert loaded_first.id == "caso_fiebre_01"

        patient_first = db.scalar(
            select(Patient).where(Patient.case_id == "caso_fiebre_01")
        )
        assert patient_first is not None
        first_patient_uuid = patient_first.id

        assert patient_first.edad_anios == Decimal("28.00")
        assert patient_first.peso_kg == Decimal("72.00")
        assert patient_first.embarazo == "no_aplica"

        # Segunda carga idempotente + seed_default_cases
        load_case_file(db, FEVER_JSON_PATH)
        seeded_ids = seed_default_cases(db)
        assert "caso_fiebre_01" in seeded_ids

        patient_second = db.scalar(
            select(Patient).where(Patient.case_id == "caso_fiebre_01")
        )
        assert patient_second is not None
        assert patient_second.id == first_patient_uuid

        candidates = db.scalars(
            select(Candidate).where(Candidate.case_id == "caso_fiebre_01")
        ).all()
        evidences = db.scalars(
            select(Evidence).where(Evidence.case_id == "caso_fiebre_01")
        ).all()
        risk_factors = db.scalars(
            select(RiskFactor).where(RiskFactor.case_id == "caso_fiebre_01")
        ).all()
        statements = db.scalars(
            select(Statement).where(Statement.case_id == "caso_fiebre_01")
        ).all()

        assert len(candidates) == 4
        assert len(evidences) == 15
        assert sum(1 for ev in evidences if ev.es_alarma) == 1
        assert len(risk_factors) == 6
        assert len(statements) == 6
    finally:
        db.close()


def test_loader_rejects_invalid_payload_without_partial_writes() -> None:
    """Un payload inválido lanza ValidationError y no deja filas parciales en PostgreSQL."""
    raw = json.loads(FEVER_JSON_PATH.read_text(encoding="utf-8"))
    bad_payload = deepcopy(raw)
    bad_case_id = "test_invalid_seed_rollback"
    bad_payload["case"]["id"] = bad_case_id
    bad_payload["patient"]["case_id"] = bad_case_id
    bad_payload["patient"]["peso_kg"] = -5.0

    db = SessionLocal()
    try:
        with pytest.raises(ValidationError):
            load_case_dict(db, bad_payload)

        assert db.get(Case, bad_case_id) is None
        assert (
            db.scalar(select(Patient).where(Patient.case_id == bad_case_id))
            is None
        )
    finally:
        db.close()


def test_prolog_facts_generation_sync_and_no_duplication() -> None:
    """Traduce hechos desde BD, sincroniza dos veces sin duplicar y consulta Prolog."""
    db = SessionLocal()
    try:
        seed_default_cases(db)
        kb_script = render_knowledge_base_from_db(db)
        assert ":- dynamic db_caso/4." in kb_script
        assert "db_caso(caso_fiebre_01," in kb_script

        count_first = prolog_engine.sync_facts_from_db(db)
        count_second = prolog_engine.sync_facts_from_db(db)
        assert count_first > 0
        assert count_first == count_second

        loaded_cases = prolog_engine.list_loaded_cases()
        assert any(item["caso_id"] == "caso_fiebre_01" for item in loaded_cases)

        summary = prolog_engine.get_loaded_case_summary("caso_fiebre_01")
        assert summary is not None
        assert summary["paciente_count"] == 1
        assert set(summary["candidatas"]) == {
            "dengue",
            "influenza",
            "covid_19",
            "faringitis_bacteriana",
        }
        assert len(summary["evidencias"]) == 15
        assert sum(1 for e in summary["evidencias"] if e["es_alarma"]) == 1
        assert summary["antecedentes_count"] == 6
        assert summary["declaraciones_count"] == 6
    finally:
        db.close()


def test_prolog_fact_escaping_handles_apostrophes_and_special_chars() -> None:
    """El generador escapa apóstrofes, saltos y normaliza átomos sin error en Prolog."""
    assert normalize_atom("Fiebre Alta (Día 1)") == "fiebre_alta_dia_1"
    assert normalize_atom("123_prueba") == "a_123_prueba"
    assert prolog_quote("Paciente's O'Connor\nlinea") == "'Paciente''s O''Connor linea'"

    raw = json.loads(FEVER_JSON_PATH.read_text(encoding="utf-8"))
    special_payload = deepcopy(raw)
    special_id = "test_escape_special_01"
    special_payload["case"]["id"] = special_id
    special_payload["case"]["titulo"] = "Caso O'Connor con 'comillas' y \\barra"
    special_payload["case"]["motivo_consulta"] = "Dolor\nen dos líneas con 'apóstrofe'"
    special_payload["patient"]["case_id"] = special_id
    special_payload["evidences"][0]["descripcion"] = "Signo's con \\escape"

    db = SessionLocal()
    try:
        load_case_dict(db, special_payload)
        prolog_engine.sync_facts_from_db(db)

        summary = prolog_engine.get_loaded_case_summary(special_id)
        assert summary is not None
        assert "O'Connor" in summary["titulo"]
        assert len(summary["evidencias"]) == 15
    finally:
        obj = db.get(Case, special_id)
        if obj is not None:
            db.delete(obj)
            db.commit()
        prolog_engine.sync_facts_from_db(db)
        db.close()


def test_startup_seed_preserves_admin_edits_and_new_evidences() -> None:
    """Re-ejecutar seed_default_cases en arranque conserva ediciones y nuevas evidencias."""
    db = SessionLocal()
    extra_ev_id = "ev_admin_extra_01"
    try:
        seed_default_cases(db)
        case_obj = db.get(Case, "caso_fiebre_01")
        assert case_obj is not None
        ev_existing = db.get(Evidence, ("caso_fiebre_01", "ev_fiebre_alta"))
        assert ev_existing is not None

        # Simula edición y alta desde el panel administrativo
        case_obj.titulo = "Fiebre editada desde administracion"
        ev_existing.descripcion = "Temperatura editada por admin"
        db.add(
            Evidence(
                case_id="caso_fiebre_01",
                id=extra_ev_id,
                tipo="signo",
                descripcion="Evidencia agregada manualmente por administrador",
                resultado="positivo",
                orden_temporal=99,
                visible_inicio=False,
                es_alarma=False,
            )
        )
        db.commit()

        # Simula reinicio ejecutando el seed automático de arranque (overwrite_existing=False)
        seeded_ids = seed_default_cases(db)
        assert "caso_fiebre_01" in seeded_ids

        db.expire_all()
        case_after = db.get(Case, "caso_fiebre_01")
        ev_after = db.get(Evidence, ("caso_fiebre_01", "ev_fiebre_alta"))
        extra_after = db.get(Evidence, ("caso_fiebre_01", extra_ev_id))
        all_evidences = db.scalars(
            select(Evidence).where(Evidence.case_id == "caso_fiebre_01")
        ).all()

        assert case_after is not None
        assert case_after.titulo == "Fiebre editada desde administracion"
        assert ev_after is not None
        assert ev_after.descripcion == "Temperatura editada por admin"
        assert extra_after is not None
        assert len(all_evidences) == 16
    finally:
        load_case_file(db, FEVER_JSON_PATH, overwrite_existing=True)
        prolog_engine.sync_facts_from_db(db)
        db.close()


def test_failed_prolog_reload_preserves_previous_facts() -> None:
    """Si falla la recarga de Prolog (pre-validación o assertz), conserva hechos previos."""
    db = SessionLocal()
    try:
        seed_default_cases(db)
        prolog_engine.sync_facts_from_db(db)
        summary_before = prolog_engine.get_loaded_case_summary("caso_fiebre_01")
        assert summary_before is not None
        assert len(summary_before["evidencias"]) == 15

        # 1. Fallo de sintaxis en la segunda cláusula -> rechazado antes de borrar previos
        with pytest.raises(PrologError):
            prolog_engine.load_dynamic_facts(
                [
                    "db_caso(caso_temporal_fallido, 'Temp', 'Motivo', basico)",
                    "db_caso(sintaxis_invalida",
                ]
            )

        assert all(
            c["caso_id"] != "caso_temporal_fallido"
            for c in prolog_engine.list_loaded_cases()
        )
        summary_after_syntax = prolog_engine.get_loaded_case_summary(
            "caso_fiebre_01"
        )
        assert summary_after_syntax == summary_before

        # 2. Fallo a mitad de assertz en segunda cláusula (predicado estático no modificable)
        with pytest.raises(PrologError):
            prolog_engine.load_dynamic_facts(
                [
                    "db_caso(caso_temporal_fallido, 'Temp', 'Motivo', basico)",
                    "ping_motor(intento_fallido)",
                ]
            )

        assert all(
            c["caso_id"] != "caso_temporal_fallido"
            for c in prolog_engine.list_loaded_cases()
        )
        summary_after_rollback = prolog_engine.get_loaded_case_summary(
            "caso_fiebre_01"
        )
        assert summary_after_rollback == summary_before
    finally:
        prolog_engine.sync_facts_from_db(db)
        db.close()
