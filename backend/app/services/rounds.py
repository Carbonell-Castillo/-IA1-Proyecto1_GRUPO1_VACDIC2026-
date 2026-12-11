"""Agregados de una ronda multicaso (O11, #49).

Solo cuentan las sesiones cerradas. Se reutilizan los datos ya persistidos:
puntaje (`sessions.score`, #40), duración (`sessions.duration_seconds`, #41)
y resultado del informe (`session_reports.outcome`, historial #47).
"""

from collections.abc import Iterable
from dataclasses import dataclass

from app.schemas.rounds import RoundStats


@dataclass(frozen=True)
class SesionDeRonda:
    status: str
    outcome: str | None
    duration_seconds: int | None
    score: float | None


def resumir_ronda(sesiones: Iterable[SesionDeRonda]) -> RoundStats:
    todas = list(sesiones)
    cerradas = [s for s in todas if s.status == "closed"]
    resultados = [s.outcome for s in cerradas]
    duraciones = [s.duration_seconds for s in cerradas if s.duration_seconds is not None]
    puntajes = [s.score for s in cerradas if s.score is not None]
    aciertos = resultados.count("acierto")
    return RoundStats(
        sesiones_total=len(todas),
        sesiones_cerradas=len(cerradas),
        sesiones_abiertas=len(todas) - len(cerradas),
        casos_resueltos=len(cerradas),
        aciertos=aciertos,
        parciales=resultados.count("parcial"),
        desaciertos=resultados.count("desacierto"),
        evidencia_insuficiente=resultados.count("evidencia_insuficiente"),
        precision_pct=round(aciertos * 100 / len(cerradas), 1) if cerradas else None,
        duracion_total_segundos=sum(duraciones),
        duracion_promedio_segundos=round(sum(duraciones) / len(duraciones), 1) if duraciones else None,
        puntaje_total=round(sum(puntajes), 2),
        puntaje_promedio=round(sum(puntajes) / len(puntajes), 2) if puntajes else None,
    )
