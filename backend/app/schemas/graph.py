"""Esquemas Pydantic del grafo clínico enfermedad-síntoma-medicamento."""

from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, Field

GraphNodeType = Literal["enfermedad", "sintoma", "medicamento"]


class GraphNode(BaseModel):
    """Nodo tipado del grafo clínico enriquecido con etiqueta legible."""

    id: str
    raw_id: str
    type: GraphNodeType
    subtype: str
    label: str
    metadata: dict[str, Any] = Field(default_factory=dict)


class GraphEdge(BaseModel):
    """Arista dirigida entre dos nodos del grafo clínico derivada de SWI-Prolog."""

    id: str
    source: str
    target: str
    relation_type: str
    relation_label: str
    rule_id: str


class GraphMeta(BaseModel):
    """Metadatos de trazabilidad y estado del grafo devuelto para la sesión."""

    session_id: UUID
    case_id: str
    case_title: str
    status: Literal["open", "closed"]
    revealed_count: int
    includes_pharmacy: bool
    node_counts: dict[str, int]
    edge_count: int
    empty_reason: str | None = None


class SessionGraphResponse(BaseModel):
    """Respuesta completa de GET /sessions/{session_id}/graph."""

    nodes: list[GraphNode] = Field(default_factory=list)
    edges: list[GraphEdge] = Field(default_factory=list)
    meta: GraphMeta
