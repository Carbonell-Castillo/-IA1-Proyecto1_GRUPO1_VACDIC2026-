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


class HechoBaseConocimiento(BaseModel):
    """Proyección segura de un hecho activo, sin valores ni descripciones clínicas."""

    id: str
    categoria: str | None = None
    orden_temporal: int | None = None
    fuente: str | None = None
    concepto: str | None = None
    nombre: str | None = None
    principio_activo: str | None = None
    clase_farmacologica: str | None = None
    presentacion: str | None = None
    via: str | None = None
    activo: bool | None = None


class CategoriaBaseConocimiento(BaseModel):
    """Estado de integración de una categoría de hechos en SWI-Prolog."""

    estado: Literal["integrada", "no_integrada"]
    hechos: list[HechoBaseConocimiento] = Field(default_factory=list)


class CasoBaseConocimiento(BaseModel):
    """Hechos de un caso actualmente cargados en el motor Prolog."""

    caso_id: str
    titulo: str
    dificultad: str
    pacientes: CategoriaBaseConocimiento
    candidatas: CategoriaBaseConocimiento
    evidencias: CategoriaBaseConocimiento
    antecedentes: CategoriaBaseConocimiento
    declaraciones: CategoriaBaseConocimiento


class BaseConocimientoResponse(BaseModel):
    """Vista administrativa de hechos activos consultados desde Prolog."""

    motor: Literal["swi_prolog"] = "swi_prolog"
    estado: Literal["ok", "sin_hechos"]
    control_acceso: Literal["token_compartido"] = "token_compartido"
    casos: list[CasoBaseConocimiento] = Field(default_factory=list)
    catalogo_farmacia: CategoriaBaseConocimiento
