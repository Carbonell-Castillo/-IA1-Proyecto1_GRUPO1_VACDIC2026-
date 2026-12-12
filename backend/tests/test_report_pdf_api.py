"""Pruebas reales de exportación PDF del informe persistido con ReportLab, PostgreSQL y pypdf (#46)."""

from datetime import datetime, timedelta, timezone
import io
import re
from uuid import UUID, uuid4

from fastapi.testclient import TestClient
from pypdf import PdfReader

from app import main
from app.db import SessionLocal
from app.models import Session as SessionModel, SessionReport
from app.services.prolog_engine import prolog_engine

DIGESTIVO_STEPS = (
    ("revelar_evidencia", "ev_nauseas_intensas"),
    ("revelar_evidencia", "ev_vomitos_repetidos"),
    ("revelar_evidencia", "ev_colico_abdominal"),
    ("revelar_evidencia", "ev_diarrea_acuosa"),
    ("revelar_antecedente", "ant_ingesta_alimento_riesgo"),
    ("revelar_evidencia", "ev_inicio_subito_postprandial"),
    ("revelar_antecedente", "ant_comensales_afectados"),
)


def _cleanup(session_ids: list[str]) -> None:
    with SessionLocal() as db:
        for sid in session_ids:
            row = db.get(SessionModel, UUID(sid))
            if row is not None:
                db.delete(row)
        db.commit()


def _extract_pdf_text(pdf_bytes: bytes) -> str:
    reader = PdfReader(io.BytesIO(pdf_bytes))
    return "\n".join(page.extract_text() or "" for page in reader.pages)


def test_pdf_export_matches_web_report_and_does_not_call_prolog(monkeypatch) -> None:
    """GET /sessions/{id}/report/pdf refleja el informe persistido sin invocar SWI-Prolog."""
    created_sessions: list[str] = []
    clinical_note = (
        "Nota clínica con acentos: Diagnóstico, fármaco, evolución, niños & evaluación <5 mg/kg > 0."
    )

    try:
        with TestClient(main.app) as client:
            created = client.post(
                "/sessions",
                json={"case_id": "caso_digestivo_01", "difficulty": "normal"},
            )
            assert created.status_code == 201, created.text
            sid = created.json()["id"]
            created_sessions.append(sid)

            for action_type, target_id in DIGESTIVO_STEPS:
                act = client.post(
                    f"/sessions/{sid}/actions",
                    json={"action_type": action_type, "target_id": target_id},
                )
                assert act.status_code == 200, act.text

            finish = client.post(
                f"/sessions/{sid}/finish",
                json={
                    "user_diagnosis": "intoxicacion_alimentaria",
                    "clinical_notes": clinical_note,
                },
            )
            assert finish.status_code == 200, finish.text

            web_report = client.get(f"/sessions/{sid}/report").json()

            def _fail_prolog(*_args, **_kwargs):
                raise AssertionError("La exportación a PDF no debe consultar SWI-Prolog.")

            for method_name in (
                "ping",
                "evaluar_diagnostico",
                "evaluar_sesion_candidatas",
                "evaluar_alarmas",
                "detectar_contradicciones",
                "recomendar_tratamiento",
            ):
                monkeypatch.setattr(prolog_engine, method_name, _fail_prolog)

            pdf_resp = client.get(f"/sessions/{sid}/report/pdf")
            assert pdf_resp.status_code == 200, pdf_resp.text
            assert "application/pdf" in pdf_resp.headers["content-type"].lower()
            disposition = pdf_resp.headers.get("content-disposition", "")
            assert "attachment;" in disposition and ".pdf" in disposition
            assert pdf_resp.headers.get("cache-control") == "no-store"
            assert pdf_resp.headers.get("x-content-type-options") == "nosniff"
            assert pdf_resp.content.startswith(b"%PDF-")

            reader = PdfReader(io.BytesIO(pdf_resp.content))
            assert len(reader.pages) >= 1
            pdf_text = _extract_pdf_text(pdf_resp.content)
            normalized = " ".join(pdf_text.split())

            # Fidelidad contra el informe web y preservación de acentos/caracteres XML
            assert web_report["case_title"] in normalized
            assert web_report["user_diagnosis_name"] in normalized
            assert web_report["engine_diagnosis_name"] in normalized
            assert "Diagnóstico, fármaco, evolución, niños & evaluación <5 mg/kg > 0." in normalized
            assert "med_ondansetron_4_tab" in normalized
            assert "Ondansetron" in normalized
            assert "salicilatos" in normalized
            assert "r_farm_desc_alergia" in normalized
            assert web_report["evaluacion_prolog"][0]["nombre"] in normalized

            for forbidden in ("#46", "#29", "O08", "B29", "M3"):
                assert forbidden not in normalized
    finally:
        _cleanup(created_sessions)


def test_pdf_preserves_insufficient_evidence_without_safe_medication_claim() -> None:
    created_sessions: list[str] = []
    try:
        with TestClient(main.app) as client:
            created = client.post(
                "/sessions",
                json={"case_id": "caso_respiratorio_01", "difficulty": "normal"},
            )
            assert created.status_code == 201
            session_id = created.json()["id"]
            created_sessions.append(session_id)

            finish = client.post(
                f"/sessions/{session_id}/finish",
                json={"user_diagnosis": "sinusitis"},
            )
            assert finish.status_code == 200
            report = finish.json()["report"]
            assert report["diagnostico_prolog"]["estado_diagnostico"] != "confirmado_probable"
            assert report["farmacia"]["estado_farmacia"] == "evidencia_insuficiente"
            assert report["farmacia"]["recomendados"] == []

            pdf = client.get(f"/sessions/{session_id}/report/pdf")
            assert pdf.status_code == 200
            text = " ".join(_extract_pdf_text(pdf.content).split())
            assert "Evidencia clínica insuficiente" in text
            assert "Sin diagnóstico sustentado por la sesión" in text
            assert "no sustenta un diagnóstico para seleccionar tratamiento" in text
            assert "No se emitieron recomendaciones: los hallazgos revelados" in text
            assert "azitromicina" not in text.lower()
            assert "doxiciclina" not in text.lower()
    finally:
        _cleanup(created_sessions)


def test_pdf_handles_long_texts_spanish_accents_and_multiple_pages() -> None:
    """Textos largos, acentos españoles y bitácora numerosa generan PDF multipágina sin cortes."""
    created_sessions: list[str] = []
    long_paragraphs = "\n\n".join(
        [
            (
                f"Párrafo clínico {idx} con caracteres del español (á é í ó ú ñ ü ¿ ¡ — ·): "
                "Evaluación exhaustiva de evolución hemodinámica, tolerancia oral, signos de alerta "
                "y criterios de referencia oportuna en población pediátrica y adulta con diagnóstico diferencial amplio."
            )
            for idx in range(1, 10)
        ]
    )
    long_explanation = (
        "Explicación extensa del motor lógico con análisis detallado de signos iniciales, evolución temporal, "
        "antecedentes epidemiológicos y validación farmacológica completa (á é í ó ú ñ ü ¿ ¡ — ·). "
        * 5
    ).strip()

    try:
        sid = uuid4()
        now = datetime(2026, 12, 11, 10, 30, 0, tzinfo=timezone.utc)
        started_at = now - timedelta(minutes=7, seconds=15)

        bitacora = [
            {
                "id": str(uuid4()),
                "sequence_order": seq,
                "action_type": "revelar_evidencia",
                "target_id": f"ev_extensa_{seq:02d}",
                "categoria": "sintoma",
                "resumen": (
                    f"Hallazgo cronológico #{seq}: descripción extensa con acentos áéíóú ñü y vigilancia clínica continua."
                ),
                "created_at": (started_at + timedelta(seconds=seq * 10)).isoformat(),
            }
            for seq in range(1, 21)
        ]

        evaluacion_prolog = [
            {
                "id": f"hipotesis_larga_{idx}",
                "nombre": f"Hipótesis clínica extensa número {idx} con acentuación",
                "estado": "compatible" if idx == 1 else "descartada",
                "nivel_probabilidad": "alta" if idx == 1 else "descartada",
                "puntaje_academico": 90 if idx == 1 else 10,
                "criterios_cumplidos": ["ev_extensa_01", "ev_extensa_02"],
                "criterios_faltantes": [],
                "tiene_criterios_ocultos_pendientes": False,
                "evidencias_soporte": ["ev_extensa_01"],
                "evidencias_clave": ["ev_extensa_02"],
                "evidencias_a_favor": ["ev_extensa_01"],
                "motivos_descarte": [] if idx == 1 else ["Criterio clínico ausente en el expediente."],
                "reglas_activadas": [f"r_regla_larga_{idx}"],
                "motivo": "Evaluación multipágina",
                "explicacion": long_explanation,
            }
            for idx in range(1, 6)
        ]

        with SessionLocal() as db:
            sess = SessionModel(
                id=sid,
                case_id="caso_digestivo_01",
                difficulty="normal",
                hints_limit=3,
                hints_used=1,
                status="closed",
                started_at=started_at,
                finished_at=now,
                duration_seconds=435,
            )
            db.add(sess)
            db.flush()
            report = SessionReport(
                session_id=sid,
                user_diagnosis="intoxicacion_alimentaria",
                engine_diagnosis="intoxicacion_alimentaria",
                reference_diagnosis="intoxicacion_alimentaria",
                outcome="acierto",
                clinical_notes=long_paragraphs,
                probability_breakdown={"nota": "multipágina"},
                activated_rules=["r_comp_intox_alim", "r_regla_larga_1"],
                recommended_treatments=[],
                discarded_medications=[],
                closure_snapshot={
                    "case_title": "Caso largo multipágina con acentuación clínica",
                    "motivo_consulta": "Consulta de prueba con texto extenso y acentos á é í ó ú ñ ü ¿ ¡ — ·",
                    "user_diagnosis_name": "Intoxicación alimentaria",
                    "engine_diagnosis_name": "Intoxicación alimentaria",
                    "reference_diagnosis_name": "Intoxicación alimentaria",
                    "actions_count": len(bitacora),
                    "hints_used": 1,
                    "hints_limit": 3,
                    "difficulty": "normal",
                    "evaluacion_prolog": evaluacion_prolog,
                    "bitacora": bitacora,
                    "contradicciones": [],
                },
                referral_required=False,
            )
            db.add(report)
            db.commit()
            created_sessions.append(str(sid))

        with TestClient(main.app) as client:
            resp = client.get(f"/sessions/{sid}/report/pdf")
            assert resp.status_code == 200, resp.text
            assert resp.content.startswith(b"%PDF-")

            reader = PdfReader(io.BytesIO(resp.content))
            assert len(reader.pages) >= 2
            full_text = " ".join((p.extract_text() or "") for p in reader.pages)
            norm = " ".join(full_text.split())
            assert "Párrafo clínico 1 con caracteres del español (á é í ó ú ñ ü ¿ ¡ — ·)" in norm
            assert "Párrafo clínico 9 con caracteres del español" in norm
            assert "Hallazgo cronológico #20" in norm
            assert "07:15" in norm
    finally:
        _cleanup(created_sessions)


def test_pdf_export_errors_for_missing_or_open_session_and_legacy_report() -> None:
    """Sesión inexistente (404), sesión abierta (409) e informe legado sin farmacia (200)."""
    created_sessions: list[str] = []

    try:
        with TestClient(main.app) as client:
            # 1) UUID inexistente -> 404 JSON
            missing = client.get(f"/sessions/{uuid4()}/report/pdf")
            assert missing.status_code == 404
            assert "application/json" in missing.headers["content-type"].lower()
            assert not missing.content.startswith(b"%PDF-")
            assert missing.json()["detail"]

            # 2) Sesión abierta -> 409 JSON
            opened = client.post(
                "/sessions",
                json={"case_id": "caso_fiebre_01", "difficulty": "facil"},
            )
            assert opened.status_code == 201
            open_sid = opened.json()["id"]
            created_sessions.append(open_sid)

            open_pdf = client.get(f"/sessions/{open_sid}/report/pdf")
            assert open_pdf.status_code == 409
            assert "application/json" in open_pdf.headers["content-type"].lower()
            assert not open_pdf.content.startswith(b"%PDF-")
            assert "abierta" in open_pdf.json()["detail"].lower()

        # 3) Informe legado persistido sin farmacia/contradicciones/evaluacion_prolog -> 200 PDF explícito
        legacy_sid = uuid4()
        now = datetime(2026, 12, 11, 9, 0, 0, tzinfo=timezone.utc)
        with SessionLocal() as db:
            db.add(
                SessionModel(
                    id=legacy_sid,
                    case_id="caso_fiebre_01",
                    difficulty="facil",
                    hints_limit=5,
                    hints_used=0,
                    status="closed",
                    started_at=now - timedelta(seconds=65),
                    finished_at=now,
                    duration_seconds=65,
                )
            )
            db.flush()
            db.add(
                SessionReport(
                    session_id=legacy_sid,
                    user_diagnosis="dengue",
                    engine_diagnosis="dengue",
                    reference_diagnosis="dengue",
                    outcome="acierto",
                    clinical_notes=None,
                    probability_breakdown={},
                    activated_rules=[],
                    recommended_treatments=[],
                    discarded_medications=[],
                    closure_snapshot={},
                    referral_required=False,
                )
            )
            db.commit()
            created_sessions.append(str(legacy_sid))

        with TestClient(main.app) as client:
            legacy_pdf = client.get(f"/sessions/{legacy_sid}/report/pdf")
            assert legacy_pdf.status_code == 200
            assert "application/pdf" in legacy_pdf.headers["content-type"].lower()
            text = " ".join(_extract_pdf_text(legacy_pdf.content).split())
            assert "No se registró desglose farmacéutico detallado" in text
            assert "No se detectaron contradicciones" in text
            assert "No se registró evaluación detallada de hipótesis" in text
            assert "La sesión se cerró sin hallazgos consultados en bitácora." in text
    finally:
        _cleanup(created_sessions)
