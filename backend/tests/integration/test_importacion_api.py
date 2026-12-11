"""I04: importación JSON/CSV → transacción → caso consultable con Prolog (O10, #48)."""

from pathlib import Path
from secrets import token_urlsafe

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import select

from app.config import settings
from app.db import SessionLocal
from app.main import app
from app.models import Case, Session as SessionModel
from app.services.prolog_engine import prolog_engine

TOKEN = token_urlsafe(32)
EJEMPLOS = Path(__file__).resolve().parents[2] / "data" / "importacion"
CASO_JSON = "caso_conjuntivitis_01"
CASO_CSV = "caso_conjuntivitis_02"


def _contenido(nombre: str) -> str:
    return (EJEMPLOS / nombre).read_text(encoding="utf-8")


def _importar(client: TestClient, formato: str, contenido: str):
    return client.post(
        "/admin/cases/import",
        json={"formato": formato, "contenido": contenido},
        headers={"Authorization": f"Bearer {TOKEN}"},
    )


@pytest.fixture
def entorno(monkeypatch):
    monkeypatch.setattr(settings, "admin_api_token", TOKEN)
    sesiones: list[str] = []
    yield sesiones
    casos = (CASO_JSON, CASO_CSV, "caso_conjuntivitis_roto")
    with SessionLocal() as db:
        for row in db.scalars(select(SessionModel).where(SessionModel.case_id.in_(casos))).all():
            db.delete(row)
        db.commit()
        for case_id in casos:
            row = db.get(Case, case_id)
            if row is not None:
                db.delete(row)
        db.commit()
        prolog_engine.sync_facts_from_db(db)


def _resolver(client: TestClient, case_id: str, sesiones: list[str]) -> dict:
    """Revela todo el expediente y cierra con la candidata del motor."""
    sesion = client.post("/sessions", json={"case_id": case_id, "difficulty": "normal"}).json()["id"]
    sesiones.append(sesion)
    detalle = client.get(f"/sessions/{sesion}").json()
    for grupo in ("sintoma", "signo", "prueba", "antecedente"):
        for item in detalle["acciones_disponibles"][grupo]:
            resp = client.post(
                f"/sessions/{sesion}/actions",
                json={"action_type": item["action_type"], "target_id": item["id"]},
            )
            assert resp.status_code == 200, resp.text
    estado = client.get(f"/sessions/{sesion}").json()
    cierre = client.post(f"/sessions/{sesion}/finish", json={"user_diagnosis": "conjuntivitis_viral"})
    assert cierre.status_code == 200, cierre.text
    return {"estado": estado, "informe": cierre.json()["report"]}


@pytest.mark.parametrize(("formato", "archivo", "case_id"), [
    ("json", "ejemplo-caso.json", CASO_JSON),
    ("csv", "ejemplo-caso.csv", CASO_CSV),
])
def test_i04_caso_valido_se_importa_y_se_resuelve_con_prolog(entorno, formato, archivo, case_id) -> None:
    with TestClient(app) as client:
        resp = _importar(client, formato, _contenido(archivo))
        assert resp.status_code == 201, resp.text
        assert resp.json()["case"]["id"] == case_id

        assert case_id in {c["id"] for c in client.get("/cases").json()["items"]}

        resultado = _resolver(client, case_id, entorno)
        diag = resultado["estado"]["diagnostico_prolog"]
        assert diag["diagnostico_probable"] == "conjuntivitis_viral"
        assert diag["estado_diagnostico"] == "confirmado_probable"
        estados = {c["id"]: c["estado"] for c in resultado["estado"]["evaluacion_prolog"]}
        assert estados == {
            "conjuntivitis_viral": "compatible",
            "conjuntivitis_alergica": "evidencia_insuficiente",
            "conjuntivitis_bacteriana": "evidencia_insuficiente",
        }
        assert resultado["informe"]["outcome"] == "acierto"
        assert "r_comp_conj_viral_prueba" in resultado["informe"]["activated_rules"]


def test_i04_regla_de_exclusion_del_caso_importado(entorno) -> None:
    contenido = _contenido("ejemplo-caso.json").replace(
        '"resultado": "positivo", "dia_inicio": 2, "orden_temporal": 5',
        '"resultado": "negativo", "dia_inicio": 2, "orden_temporal": 5',
    )
    with TestClient(app) as client:
        assert _importar(client, "json", contenido).status_code == 201
        sesion = client.post("/sessions", json={"case_id": CASO_JSON, "difficulty": "normal"}).json()["id"]
        entorno.append(sesion)
        client.post(f"/sessions/{sesion}/actions", json={"action_type": "revelar_evidencia", "target_id": "ev_prueba_adenovirus"})
        evaluacion = client.get(f"/sessions/{sesion}").json()["evaluacion_prolog"]
    viral = next(c for c in evaluacion if c["id"] == "conjuntivitis_viral")
    assert viral["estado"] == "descartada"
    assert "r_excl_conj_viral_prueba_neg" in viral["reglas_activadas"]


def test_i04_error_en_la_ultima_fila_hace_rollback(entorno) -> None:
    lineas = _contenido("ejemplo-caso.csv").rstrip("\n").split("\n")
    lineas = [l.replace("caso_conjuntivitis_02", "caso_conjuntivitis_roto") for l in lineas]
    lineas.append("reglas[4].dia_max,-5")
    ultima = len(lineas)
    with TestClient(app) as client:
        resp = _importar(client, "csv", "\n".join(lineas) + "\n")
        assert resp.status_code == 422
        assert any(e["message"].startswith(f"Fila {ultima}:") for e in resp.json()["errors"])
        assert "caso_conjuntivitis_roto" not in {c["id"] for c in client.get("/cases").json()["items"]}
    with SessionLocal() as db:
        assert db.get(Case, "caso_conjuntivitis_roto") is None


def test_i04_duplicado_referencia_invalida_y_sin_credencial(entorno) -> None:
    with TestClient(app) as client:
        assert _importar(client, "json", _contenido("ejemplo-caso.json")).status_code == 201
        duplicado = _importar(client, "json", _contenido("ejemplo-caso.json"))
        assert duplicado.status_code == 409

        referencia = _contenido("ejemplo-caso.csv").replace(
            "reglas[3].candidata_id,conjuntivitis_alergica", "reglas[3].candidata_id,otitis"
        )
        resp = _importar(client, "csv", referencia)
        assert resp.status_code == 422
        assert any(e["field"] == "reglas.3.candidata_id" for e in resp.json()["errors"])
        assert CASO_CSV not in {c["id"] for c in client.get("/cases").json()["items"]}

        sin_token = client.post("/admin/cases/import", json={"formato": "json", "contenido": "{}"})
        assert sin_token.status_code == 401
