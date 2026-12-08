"""Esquemas Pydantic para las consultas al contrato base de SWI-Prolog."""

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

SafeAtomStr = Annotated[
    str,
    StringConstraints(pattern=r"^[a-z][a-z0-9_]*$", min_length=1, max_length=100),
]

EvidenceValue = Literal[
    "positivo", "negativo", "inconcluso", "desconocido", "no_aplica"
]


class EvidenciaReveladaInput(BaseModel):
    """Evidencia revelada de una sesión para enviarse a evaluar_candidata/7."""

    model_config = ConfigDict(extra="forbid")

    id: SafeAtomStr
    valor: EvidenceValue


class EvaluarCandidataRequest(BaseModel):
    """Payload de entrada para evaluar una candidata con evidencia revelada."""

    model_config = ConfigDict(extra="forbid")

    caso_id: SafeAtomStr
    sesion_id: SafeAtomStr
    candidata_id: SafeAtomStr
    evidencias_reveladas: list[EvidenciaReveladaInput] = Field(
        default_factory=list
    )


class EvaluarCandidataResponse(BaseModel):
    """Respuesta determinista de evaluar_candidata/7."""

    caso_id: str
    sesion_id: str
    candidata_id: str
    estado: str
    regla_id: str
    motivo: str


class PrologPingResponse(BaseModel):
    """Respuesta del endpoint de verificación ping_motor/1."""

    status: str
    estado: str
