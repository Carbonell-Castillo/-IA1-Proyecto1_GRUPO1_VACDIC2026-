"""Esquemas del modo multicaso: rondas, sus sesiones y estadísticas (O11, #49)."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field


class RoundSessionItem(BaseModel):
    """Sesión de una ronda, con los datos que ya guardan #40, #41 y #47."""

    id: UUID
    case_id: str
    case_title: str
    status: Literal["open", "closed"]
    difficulty: str
    started_at: datetime
    finished_at: datetime | None = None
    duration_seconds: int | None = None
    score: float | None = None
    outcome: str | None = None


class RoundStats(BaseModel):
    """Totales calculados solo con las sesiones cerradas de la ronda."""

    sesiones_total: int
    sesiones_cerradas: int
    sesiones_abiertas: int
    casos_resueltos: int
    aciertos: int
    parciales: int
    desaciertos: int
    evidencia_insuficiente: int
    precision_pct: float | None = None
    duracion_total_segundos: int
    duracion_promedio_segundos: float | None = None
    puntaje_total: float
    puntaje_promedio: float | None = None


class RoundResponse(BaseModel):
    id: UUID
    status: Literal["open", "closed"]
    created_at: datetime
    sesiones: list[RoundSessionItem] = Field(default_factory=list)
    estadisticas: RoundStats


class RoundListResponse(BaseModel):
    items: list[RoundResponse]
    total: int
