"""U12: puntuación por preguntas y pruebas (O02, #40)."""

from decimal import Decimal

import pytest

from app.services.scoring import calcular_puntuacion

TIPOS = {
    "ev_fiebre": "signo",
    "ev_vomitos": "sintoma",
    "ev_panel": "prueba",
    "ev_antigeno": "prueba",
}


def test_dos_bitacoras_con_distintos_conteos() -> None:
    corta = calcular_puntuacion(
        [("reveal_evidence", "ev_vomitos"), ("reveal_evidence", "ev_panel")], TIPOS
    )
    assert (corta.preguntas, corta.pruebas, corta.pistas) == (1, 1, 0)
    assert corta.puntaje == Decimal("93.00")

    larga = calcular_puntuacion(
        [
            ("reveal_evidence", "ev_fiebre"),
            ("reveal_evidence", "ev_vomitos"),
            ("reveal_risk", "ant_viaje"),
            ("reveal_statement", "dec_niega"),
            ("reveal_evidence", "ev_panel"),
            ("reveal_evidence", "ev_antigeno"),
            ("request_hint", "pista_1"),
        ],
        TIPOS,
    )
    assert (larga.preguntas, larga.pruebas, larga.pistas) == (4, 2, 1)
    assert larga.puntaje == Decimal("72.00")


def test_accion_repetida_por_reintento_no_descuenta_dos_veces() -> None:
    una_vez = calcular_puntuacion([("reveal_evidence", "ev_panel")], TIPOS)
    repetida = calcular_puntuacion(
        [("reveal_evidence", "ev_panel"), ("reveal_evidence", "ev_panel")], TIPOS
    )
    assert repetida == una_vez
    assert repetida.pruebas == 1


@pytest.mark.parametrize(
    ("resultado", "esperado"),
    [
        ("acierto", Decimal("93.00")),
        ("parcial", Decimal("46.50")),
        ("desacierto", Decimal("0.00")),
        ("evidencia_insuficiente", Decimal("0.00")),
    ],
)
def test_factor_del_resultado_al_cerrar(resultado: str, esperado: Decimal) -> None:
    acciones = [("reveal_evidence", "ev_vomitos"), ("reveal_evidence", "ev_panel")]
    final = calcular_puntuacion(acciones, TIPOS, resultado)
    assert final.puntaje_investigacion == 93
    assert final.puntaje == esperado


def test_el_puntaje_no_baja_de_cero() -> None:
    pistas = [("request_hint", f"pista_{i}") for i in range(12)]
    assert calcular_puntuacion(pistas, TIPOS).puntaje == Decimal("0.00")


def test_resultado_desconocido_se_rechaza() -> None:
    with pytest.raises(ValueError):
        calcular_puntuacion([], TIPOS, "ganado")
