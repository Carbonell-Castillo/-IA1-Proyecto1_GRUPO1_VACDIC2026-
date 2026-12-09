"""Esquemas Pydantic de validación para carga de casos clínicos desde JSON."""

from decimal import Decimal
from typing import Annotated, Any, Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    field_validator,
    model_validator,
)

SafeAtomStr = Annotated[
    str,
    StringConstraints(pattern=r"^[a-z][a-z0-9_]*$", min_length=1, max_length=100),
]


def _ensure_unique_ids(items: list[Any], section_name: str) -> None:
    seen: set[str] = set()
    for item in items:
        if item.id in seen:
            raise ValueError(f"ID duplicado '{item.id}' en '{section_name}'")
        seen.add(item.id)


class CaseSeedInfo(BaseModel):
    """Metadatos principales del caso clínico."""

    model_config = ConfigDict(extra="ignore")

    id: SafeAtomStr
    titulo: str = Field(min_length=1, max_length=255)
    motivo_consulta: str = Field(min_length=1)
    dificultad_sugerida: Literal["basico", "intermedio", "dificil"]
    activo: bool = True


class PatientSeedInfo(BaseModel):
    """Datos demográficos y antecedentes clínicos base del paciente ficticio."""

    model_config = ConfigDict(extra="ignore")

    id: SafeAtomStr | None = None
    case_id: SafeAtomStr | None = None
    edad_anios: Decimal = Field(ge=0)
    edad_unidad: Literal["anios"] = "anios"
    peso_kg: Decimal = Field(gt=0)
    peso_unidad: Literal["kg"] = "kg"
    sexo: str = Field(min_length=1, max_length=30)
    embarazo: Literal["positivo", "negativo", "desconocido", "no_aplica"]
    alergias: list[dict[str, Any]] = Field(default_factory=list)
    enfermedades_cronicas: list[dict[str, Any]] = Field(default_factory=list)
    medicamentos_actuales: list[dict[str, Any]] = Field(default_factory=list)


class CandidateSeedInfo(BaseModel):
    """Enfermedad candidata perteneciente al caso."""

    model_config = ConfigDict(extra="ignore")

    id: SafeAtomStr
    nombre: str = Field(min_length=1, max_length=255)
    complicaciones_asociadas: list[SafeAtomStr] = Field(default_factory=list)


class EvidenceSeedInfo(BaseModel):
    """Evidencia clínica (síntoma, signo o prueba) del caso."""

    model_config = ConfigDict(extra="ignore")

    id: SafeAtomStr
    tipo: Literal["sintoma", "signo", "prueba"]
    descripcion: str = Field(min_length=1)
    resultado: Literal["positivo", "negativo", "inconcluso"]
    valor_medido: str | None = Field(default=None, max_length=100)
    unidad: str | None = Field(default=None, max_length=50)
    dia_inicio: int | None = Field(default=None, ge=0)
    orden_temporal: int = Field(ge=1)
    visible_inicio: bool = False
    es_alarma: bool = False

    @field_validator("valor_medido", mode="before")
    @classmethod
    def normalize_valor_medido(cls, value: Any) -> str | None:
        """Convierte mediciones numéricas o textuales del JSON a str | None."""
        if value is None:
            return None
        text = str(value).strip()
        return text or None


class RiskFactorSeedInfo(BaseModel):
    """Antecedente o factor de riesgo del caso."""

    model_config = ConfigDict(extra="ignore")

    id: SafeAtomStr
    categoria: str = Field(min_length=1, max_length=100)
    descripcion: str = Field(min_length=1)
    valor: Literal["positivo", "negativo", "desconocido"]
    visible_inicio: bool = False


class StatementSeedInfo(BaseModel):
    """Declaración del paciente o acompañante."""

    model_config = ConfigDict(extra="ignore")

    id: SafeAtomStr
    fuente: Literal["paciente", "familiar"]
    texto: str = Field(min_length=1)
    momento_temporal: str | None = Field(default=None, max_length=100)
    ref_concepto: SafeAtomStr
    valor_declarado: Literal["positivo", "negativo", "desconocido", "no_aplica"]
    visible_inicio: bool = False

    @field_validator("momento_temporal", mode="before")
    @classmethod
    def normalize_momento_temporal(cls, value: Any) -> str | None:
        """Normaliza momento_temporal entero o textual a str | None."""
        if value is None:
            return None
        text = str(value).strip()
        return text or None


class CaseSeedPayload(BaseModel):
    """Contrato completo de un caso clínico JSON para carga en PostgreSQL."""

    model_config = ConfigDict(extra="ignore")

    case: CaseSeedInfo
    patient: PatientSeedInfo
    candidates: list[CandidateSeedInfo] = Field(min_length=1)
    evidences: list[EvidenceSeedInfo] = Field(min_length=1)
    risk_factors: list[RiskFactorSeedInfo] = Field(default_factory=list)
    statements: list[StatementSeedInfo] = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_integrity(self) -> "CaseSeedPayload":
        """Valida consistencia de case_id y unicidad de IDs internos."""
        if self.patient.case_id is not None and self.patient.case_id != self.case.id:
            raise ValueError(
                f"patient.case_id ('{self.patient.case_id}') no coincide con case.id ('{self.case.id}')"
            )
        _ensure_unique_ids(self.candidates, "candidates")
        _ensure_unique_ids(self.evidences, "evidences")
        _ensure_unique_ids(self.risk_factors, "risk_factors")
        _ensure_unique_ids(self.statements, "statements")
        return self
