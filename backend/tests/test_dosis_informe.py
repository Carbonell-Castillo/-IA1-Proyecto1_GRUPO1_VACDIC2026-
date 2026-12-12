"""Dosis por peso y edad de dosis.pl en el informe y el PDF (O07, #45)."""

from uuid import UUID

import pytest
from fastapi.testclient import TestClient

from app.db import SessionLocal
from app.main import app
from app.models import Session
from app.schemas.sessions import DosisCalculada
from app.services.pdf_report import _format_calculated_dose
from app.services.prolog_engine import prolog_engine


def test_calcular_dosis_adulto_nino_dato_faltante_y_no_registrado() -> None:
    adulto = prolog_engine.calcular_dosis(
        medicamento_ids=["med_acetaminofen_500_tab", "med_inexistente"],
        edad_anios=28,
        peso_kg=72.0,
        embarazo="no_aplica",
        alergias_positivas=[],
        cronicas_positivas=[],
        medicamentos_actuales=[],
    )
    ace = adulto["med_acetaminofen_500_tab"]
    assert ace["estado"] == "calculada"
    assert ace["valor"] == 1000
    assert ace["unidad"] == "mg"
    assert ace["frecuencia_horas"] == 6
    assert ace["max_diario"] == "3000 mg"
    assert ace["regla_id"] == "r_dosis_estandar_adulto"
    assert adulto["med_inexistente"]["regla_id"] == "r_dosis_medicamento_no_registrado"
    assert adulto["med_inexistente"]["valor"] is None

    nino = prolog_engine.calcular_dosis(
        medicamento_ids=["med_acetaminofen_500_tab"],
        edad_anios=6,
        peso_kg=20,
        embarazo="no_aplica",
        alergias_positivas=[],
        cronicas_positivas=[],
        medicamentos_actuales=[],
    )["med_acetaminofen_500_tab"]
    assert nino["estado"] == "fuera_de_alcance"
    assert nino["valor"] is None and nino["unidad"] is None

    sin_edad = prolog_engine.calcular_dosis(
        medicamento_ids=["med_acetaminofen_500_tab"],
        edad_anios=None,
        peso_kg=20,
        embarazo="no_aplica",
        alergias_positivas=[],
        cronicas_positivas=[],
        medicamentos_actuales=[],
    )["med_acetaminofen_500_tab"]
    assert sin_edad["estado"] == "dato_faltante"
    assert sin_edad["regla_id"] == "r_dosis_dato_faltante_edad"


def test_calcular_dosis_rechaza_identificador_inseguro() -> None:
    with pytest.raises(ValueError):
        prolog_engine.calcular_dosis(
            medicamento_ids=["Med) , halt"],
            edad_anios=30,
            peso_kg=70,
            embarazo="no_aplica",
            alergias_positivas=[],
            cronicas_positivas=[],
            medicamentos_actuales=[],
        )


def test_formato_pdf_de_la_dosis_calculada() -> None:
    calculada = DosisCalculada(
        estado="calculada",
        valor=1000.0,
        unidad="mg",
        frecuencia_horas=6.0,
        max_diario="3000 mg",
        regla_id="r_dosis_estandar_adulto",
        motivo="dosis_estandar_verificada_dailymed",
    )
    assert _format_calculated_dose(calculada) == (
        "1000 mg cada 6 h (máx. 3000 mg en 24 h) · regla r_dosis_estandar_adulto"
    )
    faltante = DosisCalculada(
        estado="dato_faltante",
        regla_id="r_dosis_dato_faltante_edad",
        motivo="falta_edad_paciente_para_validar_rango",
    )
    assert _format_calculated_dose(faltante) == (
        "No calculada: falta un dato del paciente (falta edad paciente para validar rango)"
        " · regla r_dosis_dato_faltante_edad"
    )
    assert _format_calculated_dose(None) is None


def test_informe_persiste_la_dosis_calculada_del_recomendado() -> None:
    session_id = None
    try:
        with TestClient(app) as client:
            created = client.post(
                "/sessions", json={"case_id": "caso_fiebre_01", "difficulty": "normal"}
            )
            assert created.status_code == 201
            session_id = created.json()["id"]
            for action_type, target in (
                ("revelar_evidencia", "ev_fiebre_alta"),
                ("revelar_evidencia", "ev_dolor_retroocular"),
                ("revelar_evidencia", "ev_mialgias_artralgias"),
                ("revelar_antecedente", "ant_viaje_zona_endemica"),
                ("revelar_evidencia", "ev_ns1_dengue"),
            ):
                resp = client.post(
                    f"/sessions/{session_id}/actions",
                    json={"action_type": action_type, "target_id": target},
                )
                assert resp.status_code == 200

            finish = client.post(
                f"/sessions/{session_id}/finish", json={"user_diagnosis": "dengue"}
            )
            assert finish.status_code == 200
            farmacia = finish.json()["report"]["farmacia"]
            ace = next(
                item
                for item in farmacia["recomendados"]
                if item["medicamento_id"] == "med_acetaminofen_500_tab"
            )
            # Paciente del caso: 28 años y 72 kg.
            dosis = ace["dosis_calculada"]
            assert dosis["estado"] == "calculada"
            assert dosis["valor"] == 1000 and dosis["unidad"] == "mg"
            assert dosis["frecuencia_horas"] == 6
            assert dosis["regla_id"] == "r_dosis_estandar_adulto"
            assert all(alt["dosis_calculada"] is not None for alt in farmacia["alternativas"])

            # El informe guardado devuelve la misma dosis sin volver a calcularla.
            report = client.get(f"/sessions/{session_id}/report")
            assert report.status_code == 200
            saved = next(
                item
                for item in report.json()["farmacia"]["recomendados"]
                if item["medicamento_id"] == "med_acetaminofen_500_tab"
            )
            assert saved["dosis_calculada"] == dosis

            pdf = client.get(f"/sessions/{session_id}/report/pdf")
            assert pdf.status_code == 200
            assert pdf.content[:5] == b"%PDF-"
    finally:
        if session_id:
            with SessionLocal() as db:
                row = db.get(Session, UUID(session_id))
                if row is not None:
                    db.delete(row)
                db.commit()
