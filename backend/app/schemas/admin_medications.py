"""Esquemas Pydantic v2 de validación para administración y seed del catálogo farmacéutico (#27)."""

from datetime import date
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

PregnancySafety = Literal["si", "no", "precaucion", "desconocido"]


def _strip_required(value: object, label: str) -> str:
    if value is None or not isinstance(value, str):
        raise ValueError(f"{label} es obligatorio y debe ser texto.")
    cleaned = value.strip()
    if not cleaned:
        raise ValueError(f"{label} no puede estar vacío.")
    return cleaned


def _strip_optional(value: object) -> str | None:
    if value is None:
        return None
    text = str(value).strip()
    return text or None


def _normalize_optional_decimal(value: object) -> object:
    if value is None:
        return None
    if isinstance(value, bool):
        raise ValueError("Debe ingresar un valor numérico válido.")
    if isinstance(value, str):
        text = value.strip()
        if not text:
            return None
        return text
    return value


def _normalize_atom_list(value: object, label: str) -> list[str]:
    if value is None:
        return []
    if isinstance(value, str):
        items = [part.strip() for part in value.split(",") if part.strip()]
    elif isinstance(value, list):
        items: list[str] = []
        for raw in value:
            if not isinstance(raw, str):
                raise ValueError(f"Cada elemento en {label} debe ser texto.")
            cleaned = raw.strip()
            if not cleaned:
                raise ValueError(f"No se permiten elementos vacíos en {label}.")
            items.append(cleaned)
    else:
        raise ValueError(f"{label} debe enviarse como una lista de átomos.")

    seen: set[str] = set()
    for item in items:
        if item in seen:
            raise ValueError(f"Elemento duplicado '{item}' en {label}.")
        seen.add(item)
    return items


class AdminDosisReferenciaInput(BaseModel):
    """Posología estándar de referencia y metadatos ponderales opcionales."""

    model_config = ConfigDict(extra="ignore")

    valor: Decimal | None = Field(default=None, ge=0)
    unidad: str = Field(min_length=1, max_length=50)
    poblacion: SafeAtomStr
    frecuencia_horas: Decimal = Field(gt=0, le=168)
    max_diario: Decimal | None = Field(default=None, ge=0)
    max_diario_unidad: str = Field(default="no_aplica", min_length=1, max_length=50)
    estado_verificacion: SafeAtomStr = "verificado"
    nota_posologia: str | None = Field(default=None, max_length=2000)
    tabla_peso_kg: list[dict[str, Any]] | None = None
    dosis_por_kg_dia: dict[str, Any] | None = None

    @field_validator("valor", "max_diario", mode="before")
    @classmethod
    def normalize_nullable_dosage_numbers(cls, value: object) -> object:
        return _normalize_optional_decimal(value)

    @field_validator("frecuencia_horas", mode="before")
    @classmethod
    def validate_frequency(cls, value: object) -> object:
        if isinstance(value, bool):
            raise ValueError("La frecuencia en horas debe ser un número mayor que 0.")
        if isinstance(value, str):
            text = value.strip()
            if not text:
                raise ValueError("La frecuencia en horas es obligatoria.")
            return text
        return value

    @field_validator("unidad", mode="before")
    @classmethod
    def check_unidad(cls, value: object) -> str:
        return _strip_required(value, "La unidad de dosis")

    @field_validator("max_diario_unidad", mode="before")
    @classmethod
    def normalize_max_diario_unidad(cls, value: object) -> str:
        cleaned = _strip_optional(value)
        return cleaned or "no_aplica"

    @field_validator("poblacion", mode="before")
    @classmethod
    def check_poblacion(cls, value: object) -> str:
        return _strip_required(value, "La población de referencia")

    @field_validator("estado_verificacion", mode="before")
    @classmethod
    def normalize_estado_verificacion(cls, value: object) -> str:
        cleaned = _strip_optional(value)
        return cleaned or "verificado"

    @field_validator("nota_posologia", mode="before")
    @classmethod
    def normalize_nota_posologia(cls, value: object) -> str | None:
        return _strip_optional(value)


class AdminFuenteDailyMedInput(BaseModel):
    """Trazabilidad oficial del medicamento en DailyMed / literatura."""

    model_config = ConfigDict(extra="ignore")

    url: str = Field(min_length=1, max_length=500)
    setid: str | None = Field(default=None, max_length=100)
    producto_etiqueta: str | None = Field(default=None, max_length=255)
    seccion: str = Field(min_length=1, max_length=500)
    fecha_consulta: str = Field(min_length=10, max_length=20)

    @field_validator("url", mode="before")
    @classmethod
    def check_url(cls, value: object) -> str:
        text = _strip_required(value, "La URL de referencia clínica")
        if not (text.startswith("https://") or text.startswith("http://")):
            raise ValueError("La URL debe iniciar con 'https://' o 'http://'.")
        return text

    @field_validator("setid", "producto_etiqueta", mode="before")
    @classmethod
    def normalize_optional_source_fields(cls, value: object) -> str | None:
        return _strip_optional(value)

    @field_validator("seccion", mode="before")
    @classmethod
    def check_seccion(cls, value: object) -> str:
        return _strip_required(value, "La sección consultada")

    @field_validator("fecha_consulta", mode="before")
    @classmethod
    def check_fecha_consulta(cls, value: object) -> str:
        text = _strip_required(value, "La fecha de consulta")
        try:
            date.fromisoformat(text)
        except ValueError as exc:
            raise ValueError(
                "La fecha de consulta debe tener formato ISO YYYY-MM-DD."
            ) from exc
        return text


class AdminMedicationWritePayload(BaseModel):
    """Payload completo para crear o actualizar un medicamento del catálogo."""

    model_config = ConfigDict(extra="ignore")

    id: SafeAtomStr
    nombre_comercial_o_generico: str = Field(min_length=1, max_length=255)
    principio_activo: str = Field(min_length=1, max_length=150)
    clase_farmacologica: SafeAtomStr = "sin_clasificar"
    grupos_alergia: list[SafeAtomStr] = Field(default_factory=list)
    presentacion: str = Field(min_length=1, max_length=150)
    via: SafeAtomStr
    indicaciones: list[SafeAtomStr] = Field(min_length=1)
    contraindicaciones: list[SafeAtomStr] = Field(default_factory=list)
    interacciones: list[SafeAtomStr] = Field(default_factory=list)
    edad_min_anios: Decimal | None = Field(default=None, ge=0, le=130)
    edad_max_anios: Decimal | None = Field(default=None, ge=0, le=130)
    seguro_embarazo: PregnancySafety
    dosis_referencia: AdminDosisReferenciaInput
    fuente_dailymed: AdminFuenteDailyMedInput
    activo: bool = True

    @field_validator("id", mode="before")
    @classmethod
    def check_id(cls, value: object) -> str:
        return _strip_required(value, "El identificador del medicamento")

    @field_validator("nombre_comercial_o_generico", mode="before")
    @classmethod
    def check_nombre(cls, value: object) -> str:
        return _strip_required(value, "El nombre del medicamento")

    @field_validator("principio_activo", mode="before")
    @classmethod
    def check_principio_activo(cls, value: object) -> str:
        text = _strip_required(value, "El principio activo")
        import re

        if not re.fullmatch(r"^[a-z][a-z0-9_]*$", text):
            raise ValueError(
                "Debe usar minúsculas ASCII, dígitos y guion bajo (ej. acetaminofen)."
            )
        return text

    @field_validator("clase_farmacologica", mode="before")
    @classmethod
    def normalize_clase(cls, value: object) -> str:
        cleaned = _strip_optional(value)
        return cleaned or "sin_clasificar"

    @field_validator("presentacion", mode="before")
    @classmethod
    def check_presentacion(cls, value: object) -> str:
        return _strip_required(value, "La presentación")

    @field_validator("via", mode="before")
    @classmethod
    def check_via(cls, value: object) -> str:
        return _strip_required(value, "La vía de administración")

    @field_validator("grupos_alergia", mode="before")
    @classmethod
    def validate_grupos_alergia(cls, value: object) -> list[str]:
        return _normalize_atom_list(value, "grupos_alergia")

    @field_validator("indicaciones", mode="before")
    @classmethod
    def validate_indicaciones(cls, value: object) -> list[str]:
        return _normalize_atom_list(value, "indicaciones")

    @field_validator("contraindicaciones", mode="before")
    @classmethod
    def validate_contraindicaciones(cls, value: object) -> list[str]:
        return _normalize_atom_list(value, "contraindicaciones")

    @field_validator("interacciones", mode="before")
    @classmethod
    def validate_interacciones(cls, value: object) -> list[str]:
        return _normalize_atom_list(value, "interacciones")

    @field_validator("edad_min_anios", "edad_max_anios", mode="before")
    @classmethod
    def normalize_ages(cls, value: object) -> object:
        return _normalize_optional_decimal(value)

    @field_validator("seguro_embarazo", mode="before")
    @classmethod
    def normalize_seguro_embarazo(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip().lower()
        return value

    @model_validator(mode="after")
    def check_age_range_and_allergy_defaults(self) -> "AdminMedicationWritePayload":
        if (
            self.edad_min_anios is not None
            and self.edad_max_anios is not None
            and self.edad_min_anios > self.edad_max_anios
        ):
            raise ValueError(
                "La edad máxima debe ser mayor o igual que la edad mínima."
            )
        if not self.grupos_alergia:
            self.grupos_alergia = [self.principio_activo]
        return self


class AdminMedicationCounts(BaseModel):
    indicaciones: int
    contraindicaciones: int
    interacciones: int
    grupos_alergia: int


class AdminMedicationSummaryItem(BaseModel):
    id: str
    nombre_comercial_o_generico: str
    principio_activo: str
    clase_farmacologica: str
    presentacion: str
    via: str
    edad_min_anios: Decimal | None = None
    edad_max_anios: Decimal | None = None
    seguro_embarazo: str
    estado_verificacion: str
    activo: bool
    counts: AdminMedicationCounts


class AdminMedicationListResponse(BaseModel):
    items: list[AdminMedicationSummaryItem]
    total: int


class AdminMedicationDetailResponse(BaseModel):
    id: str
    nombre_comercial_o_generico: str
    principio_activo: str
    clase_farmacologica: str
    grupos_alergia: list[str]
    presentacion: str
    via: str
    indicaciones: list[str]
    contraindicaciones: list[str]
    interacciones: list[str]
    edad_min_anios: Decimal | None = None
    edad_max_anios: Decimal | None = None
    seguro_embarazo: str
    dosis_referencia: dict[str, Any]
    fuente_dailymed: dict[str, Any]
    activo: bool
    prolog_facts: list[str]
