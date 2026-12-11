"""Esquemas Pydantic y contratos de error por campo para administración de casos y pacientes."""

from datetime import datetime
from decimal import Decimal
import re
from typing import Any, Literal
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
    model_validator,
)

from app.schemas.case_seed import SafeAtomStr

ATOM_HINT_RE = re.compile(r"^[a-z][a-z0-9_]*$")

AdminDifficulty = Literal["basico", "intermedio", "dificil"]
PatientSex = Literal["masculino", "femenino"]
PregnancyStatus = Literal["positivo", "negativo", "desconocido", "no_aplica"]
EvidenceType = Literal["sintoma", "signo", "prueba"]
EvidenceResult = Literal["positivo", "negativo", "inconcluso"]
RiskFactorValue = Literal["positivo", "negativo", "desconocido"]
StatementSource = Literal["paciente", "familiar"]
StatementValue = Literal["positivo", "negativo", "desconocido", "no_aplica"]


def _strip_required(value: object, label: str) -> str:
    if not isinstance(value, str):
        raise ValueError(f"{label} debe ser una cadena de texto.")
    cleaned = value.strip()
    if not cleaned:
        raise ValueError(f"{label} es obligatorio.")
    return cleaned


def _strip_optional(value: object) -> str | None:
    if value is None:
        return None
    cleaned = str(value).strip()
    return cleaned or None


class AdminCaseFieldError(BaseModel):
    """Error de validación o conflicto ligado a un campo específico del formulario."""

    field: str
    message: str


class AdminValidationErrorResponse(BaseModel):
    """Payload estándar de respuesta 422/409 para el portal administrativo."""

    detail: str
    errors: list[AdminCaseFieldError]


class AdminCaseInput(BaseModel):
    """Datos principales del caso clínico editable."""

    model_config = ConfigDict(extra="ignore")

    id: SafeAtomStr
    titulo: str = Field(min_length=1, max_length=255)
    motivo_consulta: str = Field(min_length=1)
    dificultad_sugerida: AdminDifficulty = "intermedio"
    activo: bool = True

    @field_validator("id", mode="before")
    @classmethod
    def check_case_id(cls, value: object) -> str:
        return _strip_required(value, "El identificador del caso")

    @field_validator("titulo", mode="before")
    @classmethod
    def check_titulo(cls, value: object) -> str:
        return _strip_required(value, "El título del caso")

    @field_validator("motivo_consulta", mode="before")
    @classmethod
    def check_motivo(cls, value: object) -> str:
        return _strip_required(value, "El motivo de consulta")

    @field_validator("dificultad_sugerida", mode="before")
    @classmethod
    def normalize_difficulty(cls, value: object) -> object:
        if isinstance(value, str):
            raw = value.strip().lower()
            if raw == "facil":
                return "basico"
            if raw == "normal":
                return "intermedio"
            return raw
        return value


class AdminPatientInput(BaseModel):
    """Perfil demográfico y antecedentes base del paciente (1:1 con Case)."""

    model_config = ConfigDict(extra="ignore")

    id: str | None = None
    case_id: str | None = None
    edad_anios: Decimal = Field(ge=0, le=130)
    peso_kg: Decimal = Field(gt=0, le=500)
    sexo: PatientSex
    embarazo: PregnancyStatus
    alergias: list[dict[str, Any]] = Field(default_factory=list)
    enfermedades_cronicas: list[dict[str, Any]] = Field(default_factory=list)
    medicamentos_actuales: list[dict[str, Any]] = Field(default_factory=list)

    @field_validator("id", mode="before")
    @classmethod
    def validate_patient_uuid(cls, value: object) -> str | None:
        if value is None:
            return None
        text = str(value).strip()
        if not text:
            return None
        try:
            return str(UUID(text))
        except ValueError as exc:
            raise ValueError(
                "El identificador del paciente debe ser un UUID válido (o dejarse vacío para autogenerar)."
            ) from exc

    @field_validator("case_id", mode="before")
    @classmethod
    def normalize_case_id(cls, value: object) -> str | None:
        return _strip_optional(value)

    @field_validator("sexo", mode="before")
    @classmethod
    def normalize_sexo(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip().lower()
        return value

    @field_validator("embarazo", mode="before")
    @classmethod
    def normalize_embarazo(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip().lower()
        return value

    @model_validator(mode="after")
    def validate_pregnancy_coherence(self) -> "AdminPatientInput":
        if self.sexo == "masculino" and self.embarazo != "no_aplica":
            raise ValueError(
                "Para pacientes de sexo masculino, embarazo debe ser 'no_aplica'."
            )
        return self


class AdminCandidateInput(BaseModel):
    """Enfermedad candidata editable del expediente."""

    model_config = ConfigDict(extra="ignore")

    id: SafeAtomStr
    nombre: str = Field(min_length=1, max_length=255)
    complicaciones_asociadas: list[SafeAtomStr] = Field(default_factory=list)

    @field_validator("id", mode="before")
    @classmethod
    def check_id(cls, value: object) -> str:
        return _strip_required(value, "El identificador de la candidata")

    @field_validator("nombre", mode="before")
    @classmethod
    def check_nombre(cls, value: object) -> str:
        return _strip_required(value, "El nombre de la candidata")

    @field_validator("complicaciones_asociadas", mode="before")
    @classmethod
    def normalize_complicaciones(cls, value: object) -> list[str]:
        if value is None:
            return []
        if isinstance(value, str):
            return [part.strip() for part in value.split(",") if part.strip()]
        if isinstance(value, list):
            return [str(item).strip() for item in value if str(item).strip()]
        raise ValueError("Las complicaciones deben enviarse como una lista de identificadores.")


class AdminEvidenceInput(BaseModel):
    """Evidencia clínica (síntoma, signo o prueba) editable."""

    model_config = ConfigDict(extra="ignore")

    id: SafeAtomStr
    tipo: EvidenceType
    descripcion: str = Field(min_length=1)
    resultado: EvidenceResult
    valor_medido: str | None = Field(default=None, max_length=100)
    unidad: str | None = Field(default="no_aplica", max_length=50)
    dia_inicio: int | None = Field(default=None, ge=0)
    orden_temporal: int = Field(ge=1)
    visible_inicio: bool = False
    es_alarma: bool = False

    @field_validator("dia_inicio", mode="before")
    @classmethod
    def normalize_dia_inicio(cls, value: object) -> object:
        if value is None:
            return None
        if isinstance(value, bool):
            raise ValueError("Debe ingresar un número entero válido.")
        if isinstance(value, str):
            text = value.strip()
            if not text:
                return None
            return text
        return value

    @field_validator("id", mode="before")
    @classmethod
    def check_id(cls, value: object) -> str:
        return _strip_required(value, "El identificador de la evidencia")

    @field_validator("descripcion", mode="before")
    @classmethod
    def check_descripcion(cls, value: object) -> str:
        return _strip_required(value, "La descripción de la evidencia")

    @field_validator("valor_medido", mode="before")
    @classmethod
    def normalize_valor(cls, value: object) -> str | None:
        return _strip_optional(value)

    @field_validator("unidad", mode="before")
    @classmethod
    def normalize_unidad(cls, value: object) -> str:
        cleaned = _strip_optional(value)
        return cleaned or "no_aplica"


class AdminRiskFactorInput(BaseModel):
    """Antecedente / factor de riesgo editable."""

    model_config = ConfigDict(extra="ignore")

    id: SafeAtomStr
    categoria: str = Field(min_length=1, max_length=100)
    descripcion: str = Field(min_length=1)
    valor: RiskFactorValue
    visible_inicio: bool = False

    @field_validator("id", mode="before")
    @classmethod
    def check_id(cls, value: object) -> str:
        return _strip_required(value, "El identificador del antecedente")

    @field_validator("categoria", mode="before")
    @classmethod
    def check_categoria(cls, value: object) -> str:
        return _strip_required(value, "La categoría del antecedente").lower()

    @field_validator("descripcion", mode="before")
    @classmethod
    def check_descripcion(cls, value: object) -> str:
        return _strip_required(value, "La descripción del antecedente")


class AdminStatementInput(BaseModel):
    """Declaración clínica del paciente o acompañante editable."""

    model_config = ConfigDict(extra="ignore")

    id: SafeAtomStr
    fuente: StatementSource
    texto: str = Field(min_length=1)
    momento_temporal: str | None = Field(default=None, max_length=100)
    ref_concepto: SafeAtomStr
    valor_declarado: StatementValue
    visible_inicio: bool = False

    @field_validator("id", mode="before")
    @classmethod
    def check_id(cls, value: object) -> str:
        return _strip_required(value, "El identificador de la declaración")

    @field_validator("texto", mode="before")
    @classmethod
    def check_texto(cls, value: object) -> str:
        return _strip_required(value, "El texto de la declaración")

    @field_validator("ref_concepto", mode="before")
    @classmethod
    def check_ref_concepto(cls, value: object) -> str:
        return _strip_required(value, "El concepto de referencia")

    @field_validator("momento_temporal", mode="before")
    @classmethod
    def normalize_momento(cls, value: object) -> str | None:
        return _strip_optional(value)


class AdminCaseWritePayload(BaseModel):
    """Carga útil completa para alta o edición transaccional de un caso."""

    model_config = ConfigDict(extra="ignore")

    case: AdminCaseInput
    patient: AdminPatientInput
    candidates: list[AdminCandidateInput] = Field(min_length=1)
    evidences: list[AdminEvidenceInput] = Field(min_length=1)
    risk_factors: list[AdminRiskFactorInput] = Field(default_factory=list)
    statements: list[AdminStatementInput] = Field(default_factory=list)


class AdminCaseCounts(BaseModel):
    """Conteos por categoría de elementos del expediente."""

    candidates: int
    sintomas: int
    signos: int
    pruebas: int
    evidences: int
    risk_factors: int
    statements: int


class AdminPatientSummary(BaseModel):
    """Resumen demográfico seguro para la tabla administrativa."""

    id: UUID
    edad_anios: Decimal
    peso_kg: Decimal
    sexo: str
    embarazo: str


class AdminCaseSummaryItem(BaseModel):
    """Fila de resumen del catálogo administrativo de casos."""

    id: str
    titulo: str
    motivo_consulta: str
    dificultad_sugerida: str
    activo: bool
    created_at: datetime
    updated_at: datetime
    patient: AdminPatientSummary | None = None
    counts: AdminCaseCounts
    sessions_count: int
    has_sessions: bool


class AdminCaseListResponse(BaseModel):
    """Listado administrativo de todos los casos en PostgreSQL."""

    items: list[AdminCaseSummaryItem]
    total: int


class AdminCaseInfoOut(BaseModel):
    id: str
    titulo: str
    motivo_consulta: str
    dificultad_sugerida: str
    activo: bool
    created_at: datetime
    updated_at: datetime


class AdminPatientOut(BaseModel):
    id: UUID
    case_id: str
    edad_anios: Decimal
    peso_kg: Decimal
    sexo: str
    embarazo: str
    alergias: list[dict[str, Any]]
    enfermedades_cronicas: list[dict[str, Any]]
    medicamentos_actuales: list[dict[str, Any]]


class AdminCandidateOut(BaseModel):
    id: str
    nombre: str
    complicaciones_asociadas: list[str]


class AdminEvidenceOut(BaseModel):
    id: str
    tipo: str
    descripcion: str
    resultado: str
    valor_medido: str | None = None
    unidad: str | None = None
    dia_inicio: int | None = None
    orden_temporal: int
    visible_inicio: bool
    es_alarma: bool


class AdminRiskFactorOut(BaseModel):
    id: str
    categoria: str
    descripcion: str
    valor: str
    visible_inicio: bool


class AdminStatementOut(BaseModel):
    id: str
    fuente: str
    texto: str
    momento_temporal: str | None = None
    ref_concepto: str
    valor_declarado: str
    visible_inicio: bool


class AdminCaseDetailResponse(BaseModel):
    """Expediente administrativo completo editable desde el portal."""

    case: AdminCaseInfoOut
    patient: AdminPatientOut
    candidates: list[AdminCandidateOut]
    evidences: list[AdminEvidenceOut]
    risk_factors: list[AdminRiskFactorOut]
    statements: list[AdminStatementOut]
    sessions_count: int = 0
    referenced_candidate_ids: list[str] = Field(default_factory=list)
    referenced_target_ids: list[str] = Field(default_factory=list)
