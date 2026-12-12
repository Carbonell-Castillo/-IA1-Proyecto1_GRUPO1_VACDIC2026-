"""Esquemas Pydantic para sesiones, investigación progresiva, bitácora y cierre."""

from datetime import datetime
from decimal import Decimal
from typing import Annotated, Any, Literal, Union
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

ActionInputType = Literal[
    "revelar_evidencia",
    "revelar_antecedente",
    "revelar_declaracion",
]
ActionCategory = Literal[
    "sintoma",
    "signo",
    "prueba",
    "antecedente",
    "declaracion",
]
SessionDifficulty = Literal["facil", "normal", "dificil"]
SessionStatus = Literal["open", "closed"]
SessionOutcome = Literal[
    "acierto",
    "parcial",
    "desacierto",
    "evidencia_insuficiente",
]


class SessionCreateRequest(BaseModel):
    """Solicitud para abrir una sesión clínica aislada."""

    case_id: str = Field(..., min_length=1, max_length=100)
    difficulty: SessionDifficulty = "normal"
    round_id: UUID | None = None  # ronda multicaso abierta (#49)

    @field_validator("difficulty", mode="before")
    @classmethod
    def normalize_difficulty(cls, value: object) -> object:
        if isinstance(value, str):
            raw = value.strip().lower()
            if raw == "basico":
                return "facil"
            if raw == "intermedio":
                return "normal"
            return raw
        return value


class SessionActionCreateRequest(BaseModel):
    """Solicitud para revelar una evidencia, antecedente o declaración en sesión."""

    action_type: ActionInputType
    target_id: str = Field(..., min_length=1, max_length=100)
    idempotency_key: str | None = Field(default=None, max_length=120)


class FinishSessionRequest(BaseModel):
    """Solicitud para emitir diagnóstico final y cerrar atómicamente una sesión."""

    user_diagnosis: str = Field(..., min_length=1, max_length=100)
    clinical_notes: str | None = Field(default=None, max_length=2000)
    idempotency_key: str | None = Field(default=None, max_length=120)

    @field_validator("user_diagnosis", mode="before")
    @classmethod
    def normalize_diagnosis(cls, value: object) -> object:
        if isinstance(value, str):
            return value.strip()
        return value

    @field_validator("clinical_notes", mode="before")
    @classmethod
    def normalize_clinical_notes(cls, value: object) -> object:
        if isinstance(value, str):
            cleaned = value.strip()
            return cleaned or None
        return value


class PatientPublicInfo(BaseModel):
    """Datos públicos iniciales del paciente sin exponer antecedentes ocultos."""

    model_config = ConfigDict(from_attributes=True)

    edad_anios: Decimal
    peso_kg: Decimal
    sexo: str
    embarazo: str
    motivo_consulta: str


class HiddenClinicalActionItem(BaseModel):
    """Ítem oculto de evidencia o antecedente (cero fuga de resultados o alarmas)."""

    id: str
    categoria: Literal["sintoma", "signo", "prueba", "antecedente"]
    action_type: Literal["revelar_evidencia", "revelar_antecedente"]
    etiqueta_accion: str
    revelado: Literal[False] = False


class HiddenStatementActionItem(BaseModel):
    """Ítem oculto de declaración (solo expone etiqueta y a quién se interroga)."""

    id: str
    categoria: Literal["declaracion"] = "declaracion"
    action_type: Literal["revelar_declaracion"] = "revelar_declaracion"
    etiqueta_accion: str
    fuente: Literal["paciente", "familiar"]
    revelado: Literal[False] = False


class RevealedEvidenceItem(BaseModel):
    """Evidencia clínica revelada en esta sesión."""

    id: str
    categoria: Literal["sintoma", "signo", "prueba"]
    action_type: Literal["revelar_evidencia"] = "revelar_evidencia"
    etiqueta_accion: str
    revelado: Literal[True] = True
    descripcion: str
    resultado: str
    valor_medido: str | None = None
    unidad: str | None = None
    dia_inicio: int | None = None
    orden_temporal: int
    es_alarma: bool


class RevealedRiskItem(BaseModel):
    """Antecedente / factor de riesgo revelado en esta sesión."""

    id: str
    categoria: Literal["antecedente"] = "antecedente"
    action_type: Literal["revelar_antecedente"] = "revelar_antecedente"
    subcategoria: str
    etiqueta_accion: str
    revelado: Literal[True] = True
    descripcion: str
    valor: str


class RevealedStatementItem(BaseModel):
    """Declaración revelada del paciente o familiar en esta sesión."""

    id: str
    categoria: Literal["declaracion"] = "declaracion"
    action_type: Literal["revelar_declaracion"] = "revelar_declaracion"
    etiqueta_accion: str
    fuente: Literal["paciente", "familiar"]
    revelado: Literal[True] = True
    texto: str
    momento_temporal: str | None = None
    ref_concepto: str
    valor_declarado: str


EvidenceCatalogItem = Annotated[
    Union[HiddenClinicalActionItem, RevealedEvidenceItem],
    Field(discriminator="revelado"),
]
RiskCatalogItem = Annotated[
    Union[HiddenClinicalActionItem, RevealedRiskItem],
    Field(discriminator="revelado"),
]
StatementCatalogItem = Annotated[
    Union[HiddenStatementActionItem, RevealedStatementItem],
    Field(discriminator="revelado"),
]


class GroupedActionsCatalog(BaseModel):
    """Catálogo de acciones agrupado por categoría clínica."""

    sintoma: list[EvidenceCatalogItem]
    signo: list[EvidenceCatalogItem]
    prueba: list[EvidenceCatalogItem]
    antecedente: list[RiskCatalogItem]
    declaracion: list[StatementCatalogItem]


class CandidateEvaluationItem(BaseModel):
    """Evaluación de una candidata calculada exclusivamente en SWI-Prolog."""

    id: str
    nombre: str
    estado: str
    nivel_probabilidad: str = "indeterminado"
    puntaje_academico: int = 0
    criterios_cumplidos: list[str]
    criterios_faltantes: list[str]
    tiene_criterios_ocultos_pendientes: bool = False
    evidencias_soporte: list[str]
    evidencias_clave: list[str] = Field(default_factory=list)
    evidencias_a_favor: list[str] = Field(default_factory=list)
    motivos_descarte: list[str] = Field(default_factory=list)
    reglas_activadas: list[str]
    motivo: str
    explicacion: str


class RankingCandidataItem(BaseModel):
    """Ranking académico determinista calculado por SWI-Prolog."""

    id: str
    nombre: str
    estado: str
    nivel_probabilidad: str
    puntaje_academico: int
    evidencias_a_favor: list[str] = Field(default_factory=list)
    motivos_descarte: list[str] = Field(default_factory=list)
    reglas_activadas: list[str] = Field(default_factory=list)


class DiagnosticoPrologSummary(BaseModel):
    """Diagnóstico probable, estado global y ranking calculados en SWI-Prolog."""

    diagnostico_probable: str
    diagnostico_probable_nombre: str | None = None
    estado_diagnostico: str
    nivel_probabilidad: str
    reglas_activadas: list[str] = Field(default_factory=list)
    ranking_candidatas: list[RankingCandidataItem] = Field(default_factory=list)


class TimelineEventItem(BaseModel):
    """Evento cronológico construido exclusivamente con hallazgos revelados."""

    id: str
    categoria: Literal["sintoma", "signo", "prueba", "declaracion"]
    fuente: str | None = None
    titulo: str
    detalle: str
    resultado: str
    dia: int | None = None
    etiqueta_temporal: str
    orden_temporal: int
    es_alarma: bool = False


class ContradictionItem(BaseModel):
    """Contradicción explicada por SWI-Prolog entre datos ya revelados."""

    tipo: Literal["declaracion_vs_declaracion", "declaracion_vs_evidencia"]
    id_1: str
    id_2: str
    motivo: str
    regla_id: str


class SessionScore(BaseModel):
    """Puntaje de la sesión según la fórmula de O02 (#40)."""

    puntaje: float
    puntaje_investigacion: int
    preguntas: int
    pruebas: int
    pistas: int
    factor_resultado: float | None = None


class AlarmItem(BaseModel):
    """Alarma activada en SWI-Prolog por una evidencia ya revelada."""

    evidencia_id: str
    regla_id: str


class ComplicationItem(BaseModel):
    """Complicación vigilada por una regla de alarma activa."""

    complicacion_id: str
    candidata_id: str
    regla_id: str


class DosisCalculada(BaseModel):
    """Dosis académica por peso y edad del paciente, calculada por dosis.pl (O07, #45)."""

    estado: str
    valor: float | None = None
    unidad: str | None = None
    frecuencia_horas: float | None = None
    poblacion: str | None = None
    max_diario: str | None = None
    regla_id: str
    motivo: str
    fuente_url: str | None = None


class PharmacyRecommendedItem(BaseModel):
    """Medicamento seguro recomendado por SWI-Prolog y enriquecido desde catálogo."""

    medicamento_id: str
    nombre: str
    principio_activo: str
    clase_farmacologica: str | None = None
    presentacion: str | None = None
    via: str
    dosis_referencia: dict[str, Any] | None = None
    dosis_calculada: DosisCalculada | None = None
    fuente_dailymed: dict[str, Any] | None = None
    regla_id: str


class PharmacyDiscardedItem(BaseModel):
    """Medicamento descartado por filtros farmacéuticos o alarma clínica."""

    medicamento_id: str
    nombre: str
    principio_activo: str | None = None
    categoria: str
    dato_paciente: str
    regla_id: str


class PharmacyAlternativeItem(BaseModel):
    """Alternativa terapéutica segura propuesta por SWI-Prolog."""

    medicamento_id: str
    nombre: str
    principio_activo: str
    clase_farmacologica: str | None = None
    presentacion: str | None = None
    via: str | None = None
    dosis_referencia: dict[str, Any] | None = None
    dosis_calculada: DosisCalculada | None = None
    reemplaza_a_medicamento_id: str
    reemplaza_a_nombre: str
    regla_id: str


class PharmacyReportData(BaseModel):
    """Recomendación farmacéutica persistida al cierre de la sesión."""

    estado_farmacia: str
    resumen_codigo: str
    diagnostico_evaluado: str
    diagnostico_evaluado_nombre: str
    origen_diagnostico: Literal[
        "motor_prolog", "propuesta_usuario", "evidencia_insuficiente"
    ]
    recomendados: list[PharmacyRecommendedItem] = Field(default_factory=list)
    descartados: list[PharmacyDiscardedItem] = Field(default_factory=list)
    alternativas: list[PharmacyAlternativeItem] = Field(default_factory=list)
    reglas_activadas: list[str] = Field(default_factory=list)


class SessionActionLogItem(BaseModel):
    """Entrada cronológica en la bitácora de hallazgos revelados."""

    id: UUID
    sequence_order: int
    action_type: ActionInputType
    target_id: str
    categoria: ActionCategory
    resumen: str
    created_at: datetime


class SessionClosureSummary(BaseModel):
    """Resumen persistido del cierre para sesiones finalizadas."""

    user_diagnosis: str
    user_diagnosis_name: str
    engine_diagnosis: str
    engine_diagnosis_name: str
    reference_diagnosis: str | None = None
    reference_diagnosis_name: str | None = None
    outcome: str
    clinical_notes: str | None = None
    referral_required: bool = False
    report_created_at: datetime


class SessionDetailResponse(BaseModel):
    """Estado completo y seguro de una sesión activa o cerrada."""

    id: UUID
    round_id: UUID | None = None
    case_id: str
    case_title: str
    motivo_consulta: str
    status: SessionStatus
    difficulty: SessionDifficulty
    hints_limit: int
    hints_used: int
    actions_count: int = 0
    has_report: bool = False
    started_at: datetime
    finished_at: datetime | None = None
    duration_seconds: int | None = None
    server_now: datetime | None = None
    paciente: PatientPublicInfo
    acciones_disponibles: GroupedActionsCatalog
    evaluacion_prolog: list[CandidateEvaluationItem]
    diagnostico_prolog: DiagnosticoPrologSummary | None = None
    contradicciones: list[ContradictionItem] = Field(default_factory=list)
    requiere_referencia: bool = False
    alarmas: list[AlarmItem] = Field(default_factory=list)
    complicaciones: list[ComplicationItem] = Field(default_factory=list)
    puntuacion: SessionScore | None = None
    linea_temporal: list[TimelineEventItem] = Field(default_factory=list)
    bitacora: list[SessionActionLogItem]
    resumen_cierre: SessionClosureSummary | None = None


class SessionActionExecutionResponse(BaseModel):
    """Respuesta al ejecutar una revelación progresiva en una sesión."""

    already_revealed: bool
    action: SessionActionLogItem
    session: SessionDetailResponse


class HintSuggestedAction(BaseModel):
    """Acción pendiente identificada por la pista, sin incluir su resultado."""

    action_type: ActionInputType
    target_id: str
    etiqueta_accion: str


class SessionHintRequest(BaseModel):
    """Clave estable para reintentar una misma solicitud de pista."""

    idempotency_key: str | None = Field(default=None, min_length=1, max_length=120)


class SessionHintResponse(BaseModel):
    """Pista progresiva y estado persistido del cupo de una sesión."""

    session_id: UUID
    estado_pista: Literal[
        "pista_disponible", "cupo_agotado", "sin_acciones_pendientes"
    ]
    tipo_pista: Literal["orientacion", "accion_sugerida", "sin_pista_disponible"]
    numero_pista: int | None = None
    hints_used: int
    hints_limit: int
    hints_remaining: int
    objetivo_sugerido: str | None = None
    regla_id: str
    mensaje: str
    accion_sugerida: HintSuggestedAction | None = None
    puntuacion: SessionScore


class SessionActionsListResponse(BaseModel):
    """Bitácora ordenada y conteo exacto de acciones de una sesión."""

    session_id: UUID
    case_id: str
    status: SessionStatus
    started_at: datetime
    finished_at: datetime | None = None
    duration_seconds: int | None = None
    server_now: datetime | None = None
    actions_count: int
    actions: list[SessionActionLogItem]


class SessionListItem(BaseModel):
    """Elemento seguro de historial de sesiones abiertas y cerradas."""

    id: UUID
    round_id: UUID | None = None
    case_id: str
    case_title: str
    status: SessionStatus
    difficulty: SessionDifficulty
    started_at: datetime
    finished_at: datetime | None = None
    duration_seconds: int | None = None
    server_now: datetime | None = None
    actions_count: int
    hints_used: int
    hints_limit: int
    has_report: bool
    user_diagnosis: str | None = None
    user_diagnosis_name: str | None = None
    engine_diagnosis: str | None = None
    engine_diagnosis_name: str | None = None
    outcome: str | None = None
    clinical_notes: str | None = None
    score: float | None = None


class SessionListResponse(BaseModel):
    """Respuesta paginada/listado de sesiones clínicas."""

    items: list[SessionListItem]
    total: int
    server_now: datetime | None = None


class SessionReportResponse(BaseModel):
    """Informe final inmutable persistido al cerrar una sesión."""

    report_id: UUID
    session_id: UUID
    case_id: str
    case_title: str
    motivo_consulta: str
    status: Literal["closed"] = "closed"
    difficulty: SessionDifficulty
    hints_limit: int
    hints_used: int
    started_at: datetime
    finished_at: datetime
    duration_seconds: int
    server_now: datetime | None = None
    actions_count: int
    user_diagnosis: str
    user_diagnosis_name: str
    engine_diagnosis: str
    engine_diagnosis_name: str
    reference_diagnosis: str | None = None
    reference_diagnosis_name: str | None = None
    outcome: str
    clinical_notes: str | None = None
    referral_required: bool
    alarmas: list[AlarmItem] = Field(default_factory=list)
    complicaciones: list[ComplicationItem] = Field(default_factory=list)
    diagnostico_prolog: DiagnosticoPrologSummary | None = None
    contradicciones: list[ContradictionItem] = Field(default_factory=list)
    farmacia: PharmacyReportData | None = None
    puntuacion: SessionScore | None = None
    activated_rules: list[str]
    probability_breakdown: dict[str, Any]
    recommended_treatments: list[Any] = Field(default_factory=list)
    discarded_medications: list[Any] = Field(default_factory=list)
    evaluacion_prolog: list[CandidateEvaluationItem]
    bitacora: list[SessionActionLogItem]
    created_at: datetime


class FinishSessionResponse(BaseModel):
    """Respuesta idempotente y atómica de POST /sessions/{id}/finish."""

    already_closed: bool
    report: SessionReportResponse
    server_now: datetime | None = None
