"""Esquemas Pydantic seguros para el selector público de casos clínicos."""

from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict

CaseStatus = Literal["sin_iniciar", "en_progreso", "resuelto"]
DifficultyFilter = Literal["facil", "normal", "dificil"]


class CaseListItem(BaseModel):
    """Metadatos públicos de un caso clínico sin exponer evidencias ocultas."""

    model_config = ConfigDict(extra="forbid")

    id: str
    titulo: str
    motivo_consulta: str
    dificultad_sugerida: str
    activo: bool
    estado: CaseStatus
    active_session_id: UUID | None = None
    last_closed_session_id: UUID | None = None


class CaseListResponse(BaseModel):
    """Respuesta paginada/listada de casos activos disponibles para investigar."""

    items: list[CaseListItem]
    total: int
