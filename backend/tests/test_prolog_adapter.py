"""Pruebas del adaptador PySwip, aislamiento por sesión, concurrencia y validación."""

from concurrent.futures import ThreadPoolExecutor

from fastapi.testclient import TestClient
import pytest

from app.main import app
from app.services.prolog_engine import prolog_engine


def test_ping_motor_via_service_and_http() -> None:
    """ping_motor/1 debe devolver ok_logic_detective por servicio y por HTTP."""
    assert prolog_engine.ping() == "ok_logic_detective"

    with TestClient(app) as client:
        response = client.get("/api/prolog/ping")
    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "estado": "ok_logic_detective",
    }


def test_evaluar_candidata_contract_states_and_session_isolation() -> None:
    """Reproduce los 3 estados del contrato demostrando aislamiento entre sesiones."""
    with TestClient(app) as client:
        # Sesión 2 revela evidencias compatibles -> compatible
        resp_compatible = client.post(
            "/api/prolog/evaluar",
            json={
                "caso_id": "caso_demo",
                "sesion_id": "sesion_2",
                "candidata_id": "enf_demo_a",
                "evidencias_reveladas": [
                    {"id": "ev_fiebre", "valor": "positivo"},
                    {"id": "ev_dolor_retroocular", "valor": "positivo"},
                ],
            },
        )
        assert resp_compatible.status_code == 200
        assert resp_compatible.json() == {
            "caso_id": "caso_demo",
            "sesion_id": "sesion_2",
            "candidata_id": "enf_demo_a",
            "estado": "compatible",
            "regla_id": "r_demo_comp_a",
            "motivo": "cumple_criterios_minimos",
        }

        # Sesión 1 sin evidencias reveladas NO se contamina por sesion_2
        resp_insuficiente = client.post(
            "/api/prolog/evaluar",
            json={
                "caso_id": "caso_demo",
                "sesion_id": "sesion_1",
                "candidata_id": "enf_demo_a",
                "evidencias_reveladas": [],
            },
        )
        assert resp_insuficiente.status_code == 200
        assert resp_insuficiente.json() == {
            "caso_id": "caso_demo",
            "sesion_id": "sesion_1",
            "candidata_id": "enf_demo_a",
            "estado": "evidencia_insuficiente",
            "regla_id": "r_demo_insuf",
            "motivo": "faltan_evidencias_reveladas",
        }

        # Sesión 3 con criterio de exclusión revelado -> descartada
        resp_descartada = client.post(
            "/api/prolog/evaluar",
            json={
                "caso_id": "caso_demo",
                "sesion_id": "sesion_3",
                "candidata_id": "enf_demo_a",
                "evidencias_reveladas": [
                    {"id": "ev_prueba_descarte", "valor": "negativo"}
                ],
            },
        )
        assert resp_descartada.status_code == 200
        assert resp_descartada.json() == {
            "caso_id": "caso_demo",
            "sesion_id": "sesion_3",
            "candidata_id": "enf_demo_a",
            "estado": "descartada",
            "regla_id": "r_demo_excl_a",
            "motivo": "criterio_exclusion_ev_prueba_descarte",
        }


def test_prolog_engine_concurrency_with_threadpool() -> None:
    """10 hilos concurrentes deben obtener resultados íntegros gracias al Lock."""
    scenarios = [
        ("ping", None, "ok_logic_detective"),
        (
            "sesion_a",
            [],
            ("evidencia_insuficiente", "r_demo_insuf", "faltan_evidencias_reveladas"),
        ),
        (
            "sesion_b",
            [("ev_fiebre", "positivo"), ("ev_dolor_retroocular", "positivo")],
            ("compatible", "r_demo_comp_a", "cumple_criterios_minimos"),
        ),
        (
            "sesion_c",
            [("ev_prueba_descarte", "negativo")],
            ("descartada", "r_demo_excl_a", "criterio_exclusion_ev_prueba_descarte"),
        ),
    ]

    def run_task(index: int) -> tuple[object, object]:
        kind, evidences, expected = scenarios[index % len(scenarios)]
        if kind == "ping":
            return prolog_engine.ping(), expected
        result = prolog_engine.evaluar_candidata(
            caso_id="caso_demo",
            sesion_id=f"{kind}_{index}",
            candidata_id="enf_demo_a",
            evidencias_reveladas=evidences,  # type: ignore[arg-type]
        )
        actual = (result["estado"], result["regla_id"], result["motivo"])
        return actual, expected

    with ThreadPoolExecutor(max_workers=10) as pool:
        outcomes = list(pool.map(run_task, range(40)))

    assert len(outcomes) == 40
    for actual, expected in outcomes:
        assert actual == expected


@pytest.mark.parametrize(
    "bad_atom",
    ["CasoDemo", "caso-demo", "caso_demo), halt.", "123_caso", ""],
)
def test_service_rejects_unsafe_prolog_atoms(bad_atom: str) -> None:
    """El adaptador bloquea átomos inválidos antes de construir consultas Prolog."""
    with pytest.raises(ValueError):
        prolog_engine.evaluar_candidata(
            caso_id=bad_atom,
            sesion_id="sesion_1",
            candidata_id="enf_demo_a",
            evidencias_reveladas=[],
        )


def test_http_returns_422_on_invalid_payloads() -> None:
    """FastAPI devuelve 422 ante átomos inválidos, valores fuera de dominio o campos extra."""
    with TestClient(app) as client:
        r_bad_id = client.post(
            "/api/prolog/evaluar",
            json={
                "caso_id": "Caso-Invalido",
                "sesion_id": "sesion_1",
                "candidata_id": "enf_demo_a",
                "evidencias_reveladas": [],
            },
        )
        assert r_bad_id.status_code == 422

        r_bad_val = client.post(
            "/api/prolog/evaluar",
            json={
                "caso_id": "caso_demo",
                "sesion_id": "sesion_1",
                "candidata_id": "enf_demo_a",
                "evidencias_reveladas": [
                    {"id": "ev_fiebre", "valor": "quizas"}
                ],
            },
        )
        assert r_bad_val.status_code == 422

        r_malformed = client.post(
            "/api/prolog/evaluar",
            json={"caso_id": "caso_demo"},
        )
        assert r_malformed.status_code == 422
