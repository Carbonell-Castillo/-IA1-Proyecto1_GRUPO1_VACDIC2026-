"""Pruebas iniciales de conectividad /health, esquema de 11 tablas y constraints."""

from decimal import Decimal
from pathlib import Path

import pytest
from alembic.script import ScriptDirectory
from fastapi.testclient import TestClient
from sqlalchemy import inspect, select
from sqlalchemy.exc import IntegrityError

from app.db import SessionLocal, engine
from app.main import app
from app.models import (
    Candidate,
    Case,
    Evidence,
    Medication,
    MulticaseRound,
    Patient,
    RiskFactor,
    Session,
    SessionAction,
    SessionReport,
    Statement,
)

EXPECTED_TABLES = {
    "cases",
    "patients",
    "candidates",
    "evidences",
    "risk_factors",
    "statements",
    "medications",
    "multicase_rounds",
    "sessions",
    "session_actions",
    "session_reports",
}


def test_health_endpoint_returns_ok() -> None:
    """GET /health debe responder 200 y confirmar estado de API y PostgreSQL."""
    with TestClient(app) as client:
        response = client.get("/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["database"] == "ok"
    assert payload["prolog"] == "ok_logic_detective"
    migrations = ScriptDirectory(str(Path(__file__).resolve().parents[1] / "alembic"))
    expected_revision = migrations.get_current_head()
    assert expected_revision is not None
    assert payload["alembic_revision"] == expected_revision


def test_alembic_schema_contains_all_11_tables() -> None:
    """Verifica que Alembic creó exactamente las 11 tablas del modelo ER."""
    inspector = inspect(engine)
    existing_tables = set(inspector.get_table_names())
    assert EXPECTED_TABLES.issubset(existing_tables)


def test_insert_and_read_full_domain_graph() -> None:
    """Inserta y lee registros en las 11 tablas y limpia los datos de prueba."""
    case_id = "test_case_schema_01"
    med_id = "test_med_paracetamol_01"

    db = SessionLocal()
    try:
        case = Case(
            id=case_id,
            titulo="Caso de prueba esquema",
            motivo_consulta="Fiebre de 3 días",
            dificultad_sugerida="normal",
            activo=True,
        )
        patient = Patient(
            case_id=case_id,
            edad_anios=Decimal("28.00"),
            peso_kg=Decimal("68.50"),
            sexo="F",
            embarazo="negativo",
            alergias=[],
            enfermedades_cronicas=[],
            medicamentos_actuales=[],
        )
        candidate = Candidate(
            case_id=case_id,
            id="dengue",
            nombre="Dengue",
            complicaciones_asociadas=["dengue_grave"],
        )
        evidence = Evidence(
            case_id=case_id,
            id="ev_fiebre",
            tipo="signo",
            descripcion="Fiebre cuantificada",
            resultado="positivo",
            valor_medido="39.2",
            unidad="C",
            dia_inicio=1,
            orden_temporal=1,
            visible_inicio=True,
            es_alarma=False,
        )
        risk = RiskFactor(
            case_id=case_id,
            id="rf_zona_endemia",
            categoria="epidemiologico",
            descripcion="Residencia en zona endémica",
            valor="positivo",
            visible_inicio=False,
        )
        statement = Statement(
            case_id=case_id,
            id="st_niega_fiebre",
            fuente="paciente",
            texto="No he tenido fiebre",
            momento_temporal="inicio",
            ref_concepto="fiebre",
            valor_declarado="negativo",
            visible_inicio=True,
        )
        medication = Medication(
            id=med_id,
            nombre_comercial_o_generico="Paracetamol 500 mg",
            principio_activo="paracetamol",
            presentacion="Tableta",
            via="oral",
            indicaciones=["dengue", "fiebre"],
            contraindicaciones=["insuficiencia_hepatica"],
            interacciones=["warfarina"],
            edad_min_anios=Decimal("0.00"),
            edad_max_anios=Decimal("120.00"),
            seguro_embarazo="si",
            dosis_referencia={
                "valor": 15,
                "unidad": "mg/kg",
                "poblacion": "adulto",
                "frecuencia": "cada 6 horas",
                "max_diario": "4000 mg",
            },
            fuente_dailymed={
                "url": "https://dailymed.nlm.nih.gov/",
                "seccion": "Dosage",
                "fecha_consulta": "2026-12-07",
            },
            activo=True,
        )
        round_obj = MulticaseRound(status="open")
        db.add_all(
            [case, patient, candidate, evidence, risk, statement, medication, round_obj]
        )
        db.flush()

        session = Session(
            case_id=case_id,
            round_id=round_obj.id,
            difficulty="normal",
            hints_limit=3,
            hints_used=0,
            status="closed",
            duration_seconds=120,
            score=Decimal("90.00"),
        )
        db.add(session)
        db.flush()

        action = SessionAction(
            session_id=session.id,
            action_type="reveal_evidence",
            target_id="ev_fiebre",
            sequence_order=1,
        )
        report = SessionReport(
            session_id=session.id,
            user_diagnosis="dengue",
            engine_diagnosis="dengue",
            probability_breakdown={"dengue": 0.85},
            activated_rules=["regla_fiebre"],
            recommended_treatments=[{"medication_id": med_id}],
            discarded_medications=[],
            referral_required=False,
        )
        db.add_all([action, report])
        db.commit()

        loaded_case = db.scalar(select(Case).where(Case.id == case_id))
        loaded_med = db.scalar(select(Medication).where(Medication.id == med_id))
        loaded_report = db.scalar(
            select(SessionReport).where(SessionReport.session_id == session.id)
        )
        assert loaded_case is not None
        assert loaded_case.patient is not None
        assert len(loaded_case.candidates) == 1
        assert len(loaded_case.evidences) == 1
        assert len(loaded_case.risk_factors) == 1
        assert len(loaded_case.statements) == 1
        assert loaded_med is not None and loaded_med.principio_activo == "paracetamol"
        assert loaded_report is not None and loaded_report.engine_diagnosis == "dengue"
    finally:
        db.rollback()
        db.query(SessionReport).filter(
            SessionReport.session_id.in_(
                db.query(Session.id).filter(Session.case_id == case_id)
            )
        ).delete(synchronize_session=False)
        db.query(SessionAction).filter(
            SessionAction.session_id.in_(
                db.query(Session.id).filter(Session.case_id == case_id)
            )
        ).delete(synchronize_session=False)
        sessions_to_delete = (
            db.query(Session).filter(Session.case_id == case_id).all()
        )
        round_ids = [s.round_id for s in sessions_to_delete if s.round_id is not None]
        db.query(Session).filter(Session.case_id == case_id).delete(
            synchronize_session=False
        )
        if round_ids:
            db.query(MulticaseRound).filter(
                MulticaseRound.id.in_(round_ids)
            ).delete(synchronize_session=False)
        db.query(Medication).filter(Medication.id == med_id).delete(
            synchronize_session=False
        )
        case_obj = db.get(Case, case_id)
        if case_obj is not None:
            db.delete(case_obj)
        db.commit()
        db.close()


def test_composite_pk_allows_shared_evidence_slug_across_cases() -> None:
    """Dos casos distintos pueden compartir el mismo id de evidencia (case_id, id)."""
    case_a = "test_case_shared_a"
    case_b = "test_case_shared_b"

    db = SessionLocal()
    try:
        db.add_all(
            [
                Case(
                    id=case_a,
                    titulo="Caso A",
                    motivo_consulta="Motivo A",
                    dificultad_sugerida="normal",
                ),
                Case(
                    id=case_b,
                    titulo="Caso B",
                    motivo_consulta="Motivo B",
                    dificultad_sugerida="normal",
                ),
                Evidence(
                    case_id=case_a,
                    id="ev_fiebre",
                    tipo="signo",
                    descripcion="Fiebre en caso A",
                    resultado="positivo",
                    orden_temporal=1,
                ),
                Evidence(
                    case_id=case_b,
                    id="ev_fiebre",
                    tipo="signo",
                    descripcion="Fiebre en caso B",
                    resultado="negativo",
                    orden_temporal=1,
                ),
            ]
        )
        db.commit()

        rows = db.scalars(select(Evidence).where(Evidence.id == "ev_fiebre")).all()
        assert {row.case_id for row in rows} >= {case_a, case_b}
    finally:
        db.rollback()
        for cid in (case_a, case_b):
            obj = db.get(Case, cid)
            if obj is not None:
                db.delete(obj)
        db.commit()
        db.close()


def test_session_actions_unique_constraint_rejects_duplicates() -> None:
    """El constraint (session_id, action_type, target_id) rechaza duplicados."""
    case_id = "test_case_action_uq"

    db = SessionLocal()
    try:
        db.add(
            Case(
                id=case_id,
                titulo="Caso idempotencia",
                motivo_consulta="Control",
                dificultad_sugerida="normal",
            )
        )
        db.flush()

        session = Session(
            case_id=case_id,
            difficulty="normal",
            hints_limit=3,
            status="open",
        )
        db.add(session)
        db.flush()

        db.add(
            SessionAction(
                session_id=session.id,
                action_type="reveal_evidence",
                target_id="ev_fiebre",
                sequence_order=1,
            )
        )
        db.commit()

        db.add(
            SessionAction(
                session_id=session.id,
                action_type="reveal_evidence",
                target_id="ev_fiebre",
                sequence_order=2,
            )
        )
        with pytest.raises(IntegrityError):
            db.commit()
    finally:
        db.rollback()
        db.query(SessionAction).filter(
            SessionAction.session_id.in_(
                db.query(Session.id).filter(Session.case_id == case_id)
            )
        ).delete(synchronize_session=False)
        db.query(Session).filter(Session.case_id == case_id).delete(
            synchronize_session=False
        )
        obj = db.get(Case, case_id)
        if obj is not None:
            db.delete(obj)
        db.commit()
        db.close()
