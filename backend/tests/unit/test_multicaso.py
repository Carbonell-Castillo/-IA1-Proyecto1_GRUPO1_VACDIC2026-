"""U14: agregación de una ronda multicaso (O11, #49)."""

from app.services.rounds import SesionDeRonda, resumir_ronda


def test_solo_cuentan_las_sesiones_cerradas() -> None:
    stats = resumir_ronda([
        SesionDeRonda(status="closed", outcome="acierto", duration_seconds=120, score=80.0),
        SesionDeRonda(status="closed", outcome="desacierto", duration_seconds=300, score=0.0),
        SesionDeRonda(status="open", outcome=None, duration_seconds=999, score=55.0),
    ])
    assert (stats.sesiones_total, stats.sesiones_cerradas, stats.sesiones_abiertas) == (3, 2, 1)
    assert stats.casos_resueltos == 2
    assert (stats.aciertos, stats.desaciertos, stats.parciales) == (1, 1, 0)
    assert stats.precision_pct == 50.0
    assert stats.duracion_total_segundos == 420
    assert stats.duracion_promedio_segundos == 210.0
    assert stats.puntaje_total == 80.0
    assert stats.puntaje_promedio == 40.0


def test_ronda_vacia_o_solo_abierta_no_divide_entre_cero() -> None:
    for sesiones in ([], [SesionDeRonda(status="open", outcome=None, duration_seconds=None, score=None)]):
        stats = resumir_ronda(sesiones)
        assert stats.casos_resueltos == 0
        assert stats.precision_pct is None
        assert stats.duracion_promedio_segundos is None
        assert stats.puntaje_promedio is None
        assert stats.puntaje_total == 0


def test_sesion_cerrada_sin_puntaje_no_altera_el_promedio() -> None:
    stats = resumir_ronda([
        SesionDeRonda(status="closed", outcome="parcial", duration_seconds=60, score=None),
        SesionDeRonda(status="closed", outcome="acierto", duration_seconds=None, score=90.0),
    ])
    assert stats.puntaje_promedio == 90.0
    assert stats.duracion_promedio_segundos == 60.0
    assert stats.parciales == 1
