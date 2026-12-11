"""Esquemas de importación de casos desde JSON o CSV (O10, #48)."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.schemas.case_seed import SafeAtomStr

MAX_IMPORT_CHARS = 1_000_000

# Solo valores concluyentes: desconocido, inconcluso o no_aplica no activan criterios (U02/U03).
RuleEvidenceValue = Literal["positivo", "negativo"]
RuleAntecedentValue = Literal["positivo", "negativo"]


class CaseImportRequest(BaseModel):
    """Archivo leído en el navegador: formato y contenido como texto."""

    formato: Literal["json", "csv"]
    contenido: str = Field(min_length=1, max_length=MAX_IMPORT_CHARS)
    nombre_archivo: str | None = Field(default=None, max_length=255)


class ImportRuleEvidence(BaseModel):
    id: SafeAtomStr
    valor: RuleEvidenceValue


class ImportRuleAntecedent(BaseModel):
    id: SafeAtomStr
    valor: RuleAntecedentValue


class ImportRule(BaseModel):
    """Regla ejecutable de un caso importado; Prolog la evalúa con el motor común."""

    model_config = ConfigDict(extra="ignore")

    regla_id: SafeAtomStr
    candidata_id: SafeAtomStr
    tipo: Literal["compatibilidad", "exclusion"]
    evidencias: list[ImportRuleEvidence] = Field(default_factory=list)
    antecedentes: list[ImportRuleAntecedent] = Field(default_factory=list)
    dia_min: int = Field(default=0, ge=0)
    dia_max: int = Field(default=365, ge=0)
    evidencia_id: SafeAtomStr | None = None
    valor: RuleEvidenceValue | None = None
    fuente_id: str | None = Field(default=None, max_length=100)
    criterio: str | None = None

    @model_validator(mode="after")
    def _criterio_ejecutable(self) -> "ImportRule":
        if self.dia_min > self.dia_max:
            raise ValueError("dia_min no puede ser mayor que dia_max.")
        if self.tipo == "compatibilidad" and not self.evidencias:
            raise ValueError("Una regla de compatibilidad necesita al menos una evidencia.")
        if self.tipo == "exclusion" and (self.evidencia_id is None or self.valor is None):
            raise ValueError("Una regla de exclusión necesita evidencia_id y valor.")
        return self


class ImportRuleSet(BaseModel):
    model_config = ConfigDict(extra="ignore")

    reglas: list[ImportRule] = Field(default_factory=list)
