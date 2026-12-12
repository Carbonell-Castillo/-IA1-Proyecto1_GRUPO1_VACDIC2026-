export type CaseStatus = "sin_iniciar" | "en_progreso" | "resuelto";
export type DifficultyFilter = "facil" | "normal" | "dificil";
export type CaseDifficulty = DifficultyFilter;
export type SessionStatus = "open" | "closed";
export type ActionInputType =
  | "revelar_evidencia"
  | "revelar_antecedente"
  | "revelar_declaracion";
export type ActionCategory =
  | "sintoma"
  | "signo"
  | "prueba"
  | "antecedente"
  | "declaracion";

export interface HealthResponse {
  status: string;
  database: string;
  prolog: string;
  alembic_revision: string | null;
}

export interface KnowledgeBaseFact {
  id: string;
  categoria?: string | null;
  orden_temporal?: number | null;
  fuente?: string | null;
  concepto?: string | null;
  nombre?: string | null;
  principio_activo?: string | null;
  clase_farmacologica?: string | null;
  presentacion?: string | null;
  via?: string | null;
  activo?: boolean | null;
}

export interface KnowledgeBaseCategory {
  estado: "integrada" | "no_integrada";
  hechos: KnowledgeBaseFact[];
}

export interface KnowledgeBaseCase {
  caso_id: string;
  titulo: string;
  dificultad: string;
  pacientes: KnowledgeBaseCategory;
  candidatas: KnowledgeBaseCategory;
  evidencias: KnowledgeBaseCategory;
  antecedentes: KnowledgeBaseCategory;
  declaraciones: KnowledgeBaseCategory;
}

export interface KnowledgeBaseResponse {
  motor: "swi_prolog";
  estado: "ok" | "sin_hechos";
  control_acceso: "token_compartido";
  casos: KnowledgeBaseCase[];
  catalogo_farmacia: KnowledgeBaseCategory;
}

export interface CaseListItem {
  id: string;
  titulo: string;
  motivo_consulta: string;
  dificultad_sugerida: string;
  activo: boolean;
  estado: CaseStatus;
  active_session_id: string | null;
  last_closed_session_id: string | null;
}

export interface CaseListResponse {
  items: CaseListItem[];
  total: number;
}

export type CasesResponse = CaseListResponse;

export interface PatientPublicInfo {
  edad_anios: number | string;
  peso_kg: number | string;
  sexo: string;
  embarazo: string;
  motivo_consulta: string;
}

export interface HiddenClinicalActionItem {
  id: string;
  categoria: "sintoma" | "signo" | "prueba" | "antecedente";
  action_type: "revelar_evidencia" | "revelar_antecedente";
  etiqueta_accion: string;
  revelado: false;
}

export interface HiddenStatementActionItem {
  id: string;
  categoria: "declaracion";
  action_type: "revelar_declaracion";
  etiqueta_accion: string;
  fuente: "paciente" | "familiar";
  revelado: false;
}

export interface RevealedEvidenceItem {
  id: string;
  categoria: "sintoma" | "signo" | "prueba";
  action_type: "revelar_evidencia";
  etiqueta_accion: string;
  revelado: true;
  descripcion: string;
  resultado: string;
  valor_medido: string | null;
  unidad: string | null;
  dia_inicio: number | null;
  orden_temporal: number;
  es_alarma: boolean;
}

export interface RevealedRiskItem {
  id: string;
  categoria: "antecedente";
  action_type: "revelar_antecedente";
  subcategoria: string;
  etiqueta_accion: string;
  revelado: true;
  descripcion: string;
  valor: string;
}

export interface RevealedStatementItem {
  id: string;
  categoria: "declaracion";
  action_type: "revelar_declaracion";
  etiqueta_accion: string;
  fuente: "paciente" | "familiar";
  revelado: true;
  texto: string;
  momento_temporal: string | null;
  ref_concepto: string;
  valor_declarado: string;
}

export type EvidenceCatalogItem =
  | HiddenClinicalActionItem
  | RevealedEvidenceItem;
export type RiskCatalogItem = HiddenClinicalActionItem | RevealedRiskItem;
export type StatementCatalogItem =
  | HiddenStatementActionItem
  | RevealedStatementItem;

export interface GroupedActionsCatalog {
  sintoma: EvidenceCatalogItem[];
  signo: EvidenceCatalogItem[];
  prueba: EvidenceCatalogItem[];
  antecedente: RiskCatalogItem[];
  declaracion: StatementCatalogItem[];
}

export interface CandidateEvaluationItem {
  id: string;
  nombre: string;
  estado: "compatible" | "descartada" | "evidencia_insuficiente" | string;
  nivel_probabilidad?: string;
  puntaje_academico?: number;
  criterios_cumplidos: string[];
  criterios_faltantes: string[];
  tiene_criterios_ocultos_pendientes?: boolean;
  evidencias_soporte: string[];
  evidencias_clave: string[];
  evidencias_a_favor?: string[];
  motivos_descarte?: string[];
  reglas_activadas: string[];
  motivo: string;
  explicacion: string;
}

export interface ContradictionItem {
  tipo: "declaracion_vs_declaracion" | "declaracion_vs_evidencia";
  id_1: string;
  id_2: string;
  motivo: string;
  regla_id: string;
}

export interface RankingCandidataItem {
  id: string;
  nombre: string;
  estado: string;
  nivel_probabilidad: string;
  puntaje_academico: number;
  evidencias_a_favor: string[];
  motivos_descarte: string[];
  reglas_activadas: string[];
}

export interface DiagnosticoPrologSummary {
  diagnostico_probable: string;
  diagnostico_probable_nombre: string | null;
  estado_diagnostico: string;
  nivel_probabilidad: string;
  reglas_activadas: string[];
  ranking_candidatas: RankingCandidataItem[];
}

export interface TimelineEventItem {
  id: string;
  categoria: "sintoma" | "signo" | "prueba" | "declaracion";
  fuente: string | null;
  titulo: string;
  detalle: string;
  resultado: string;
  dia: number | null;
  etiqueta_temporal: string;
  orden_temporal: number;
  es_alarma: boolean;
}

export interface SessionScore {
  puntaje: number;
  puntaje_investigacion: number;
  preguntas: number;
  pruebas: number;
  pistas: number;
  factor_resultado: number | null;
}

export interface AlarmItem {
  evidencia_id: string;
  regla_id: string;
}

export interface ComplicationItem {
  complicacion_id: string;
  candidata_id: string;
  regla_id: string;
}

export interface PharmacyRecommendedItem {
  medicamento_id: string;
  nombre: string;
  principio_activo: string;
  clase_farmacologica?: string | null;
  presentacion?: string | null;
  via: string;
  dosis_referencia?: Record<string, unknown> | null;
  dosis_calculada?: DosisCalculada | null;
  fuente_dailymed?: Record<string, unknown> | null;
  regla_id: string;
}

export interface PharmacyDiscardedItem {
  medicamento_id: string;
  nombre: string;
  principio_activo?: string | null;
  categoria: string;
  dato_paciente: string;
  regla_id: string;
}

export interface PharmacyAlternativeItem {
  medicamento_id: string;
  nombre: string;
  principio_activo: string;
  clase_farmacologica?: string | null;
  presentacion?: string | null;
  via?: string | null;
  dosis_referencia?: Record<string, unknown> | null;
  dosis_calculada?: DosisCalculada | null;
  reemplaza_a_medicamento_id: string;
  reemplaza_a_nombre: string;
  regla_id: string;
}

export interface PharmacyReportData {
  estado_farmacia: string;
  resumen_codigo: string;
  diagnostico_evaluado: string;
  diagnostico_evaluado_nombre: string;
  origen_diagnostico:
    | "motor_prolog"
    | "propuesta_usuario"
    | "evidencia_insuficiente";
  recomendados: PharmacyRecommendedItem[];
  descartados: PharmacyDiscardedItem[];
  alternativas: PharmacyAlternativeItem[];
  reglas_activadas: string[];
}

export interface SessionActionLogItem {
  id: string;
  sequence_order: number;
  action_type: ActionInputType;
  target_id: string;
  categoria: ActionCategory;
  resumen: string;
  created_at: string;
}

export interface SessionClosureSummary {
  user_diagnosis: string;
  user_diagnosis_name: string;
  engine_diagnosis: string;
  engine_diagnosis_name: string;
  reference_diagnosis: string | null;
  reference_diagnosis_name: string | null;
  outcome: string;
  clinical_notes: string | null;
  referral_required: boolean;
  report_created_at: string;
}

export interface DosisCalculada {
  estado: "calculada" | "dato_faltante" | "fuera_de_alcance" | "contraindicado" | string;
  valor: number | null;
  unidad: string | null;
  frecuencia_horas: number | null;
  poblacion: string | null;
  max_diario: string | null;
  regla_id: string;
  motivo: string;
  fuente_url: string | null;
}

export interface SessionDetailResponse {
  id: string;
  case_id: string;
  case_title: string;
  motivo_consulta: string;
  status: SessionStatus;
  difficulty: CaseDifficulty;
  hints_limit: number;
  hints_used: number;
  actions_count: number;
  has_report: boolean;
  started_at: string;
  finished_at: string | null;
  duration_seconds: number | null;
  server_now?: string | null;
  paciente: PatientPublicInfo;
  acciones_disponibles: GroupedActionsCatalog;
  evaluacion_prolog: CandidateEvaluationItem[];
  diagnostico_prolog?: DiagnosticoPrologSummary | null;
  contradicciones?: ContradictionItem[];
  requiere_referencia?: boolean;
  alarmas?: AlarmItem[];
  complicaciones?: ComplicationItem[];
  puntuacion?: SessionScore | null;
  linea_temporal?: TimelineEventItem[];
  bitacora: SessionActionLogItem[];
  resumen_cierre: SessionClosureSummary | null;
}

export interface SessionActionExecutionResponse {
  already_revealed: boolean;
  action: SessionActionLogItem;
  session: SessionDetailResponse;
}

export interface HintSuggestedAction {
  action_type: ActionInputType;
  target_id: string;
  etiqueta_accion: string;
}

export interface SessionHintResponse {
  session_id: string;
  estado_pista:
    | "pista_disponible"
    | "cupo_agotado"
    | "sin_acciones_pendientes";
  tipo_pista: "orientacion" | "accion_sugerida" | "sin_pista_disponible";
  numero_pista: number | null;
  hints_used: number;
  hints_limit: number;
  hints_remaining: number;
  objetivo_sugerido: string | null;
  regla_id: string;
  mensaje: string;
  accion_sugerida: HintSuggestedAction | null;
  puntuacion: SessionScore;
}

export interface SessionActionsListResponse {
  session_id: string;
  case_id: string;
  status: SessionStatus;
  started_at: string;
  finished_at: string | null;
  duration_seconds: number | null;
  server_now?: string | null;
  actions_count: number;
  actions: SessionActionLogItem[];
}

export interface SessionListItem {
  id: string;
  case_id: string;
  case_title: string;
  status: SessionStatus;
  difficulty: CaseDifficulty;
  started_at: string;
  finished_at: string | null;
  duration_seconds: number | null;
  server_now?: string | null;
  actions_count: number;
  hints_used: number;
  hints_limit: number;
  has_report: boolean;
  user_diagnosis: string | null;
  user_diagnosis_name: string | null;
  engine_diagnosis: string | null;
  engine_diagnosis_name: string | null;
  outcome: string | null;
  clinical_notes: string | null;
  score?: number | null;
}

export interface SessionListResponse {
  items: SessionListItem[];
  total: number;
  server_now?: string | null;
}

export interface SessionReportResponse {
  report_id: string;
  session_id: string;
  case_id: string;
  case_title: string;
  motivo_consulta: string;
  status: "closed";
  difficulty: CaseDifficulty;
  hints_limit: number;
  hints_used: number;
  started_at: string;
  finished_at: string;
  duration_seconds: number;
  server_now?: string | null;
  actions_count: number;
  user_diagnosis: string;
  user_diagnosis_name: string;
  engine_diagnosis: string;
  engine_diagnosis_name: string;
  reference_diagnosis: string | null;
  reference_diagnosis_name: string | null;
  outcome: string;
  clinical_notes: string | null;
  referral_required: boolean;
  alarmas?: AlarmItem[];
  complicaciones?: ComplicationItem[];
  diagnostico_prolog?: DiagnosticoPrologSummary | null;
  contradicciones?: ContradictionItem[];
  farmacia?: PharmacyReportData | null;
  puntuacion?: SessionScore | null;
  activated_rules: string[];
  probability_breakdown: Record<string, unknown>;
  recommended_treatments: unknown[];
  discarded_medications: unknown[];
  evaluacion_prolog: CandidateEvaluationItem[];
  bitacora: SessionActionLogItem[];
  created_at: string;
}

export interface FinishSessionResponse {
  already_closed: boolean;
  report: SessionReportResponse;
  server_now?: string | null;
}

export interface EvidenciaItem {
  id: string;
  valor: "positivo" | "negativo" | "inconcluso" | "desconocido" | "no_aplica";
}

export interface EvaluarRequest {
  caso_id: string;
  sesion_id: string;
  candidata_id: string;
  evidencias_reveladas: EvidenciaItem[];
}

export interface EvaluarResponse {
  caso_id: string;
  sesion_id: string;
  candidata_id: string;
  estado: string;
  regla_id: string;
  motivo: string;
}

export interface BackendResult<T> {
  ok: boolean;
  status?: number;
  data?: T;
  error?: string;
}

export interface AdminSessionResponse {
  authenticated: true;
}

export function getApiUrl(): string {
  return (process.env.API_URL || "http://localhost:8000").replace(/\/+$/, "");
}

export async function fetchBackendHealth(): Promise<
  BackendResult<HealthResponse>
> {
  try {
    const response = await fetch(`${getApiUrl()}/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        error: `FastAPI /health respondió HTTP ${response.status}`,
      };
    }
    const data = (await response.json()) as HealthResponse;
    return { ok: true, status: response.status, data };
  } catch (error) {
    return {
      ok: false,
      status: 503,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo conectar con FastAPI",
    };
  }
}

export async function fetchCases(filters?: {
  dificultad?: string;
  estado?: string;
}): Promise<BackendResult<CasesResponse>> {
  const params = new URLSearchParams();
  if (filters?.dificultad) {
    params.set("dificultad", filters.dificultad);
  }
  if (filters?.estado) {
    params.set("estado", filters.estado);
  }
  const queryString = params.toString();
  const targetUrl = `${getApiUrl()}/cases${queryString ? `?${queryString}` : ""}`;

  try {
    const response = await fetch(targetUrl, {
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        error: `No fue posible obtener los casos (HTTP ${response.status}).`,
      };
    }
    const data = (await response.json()) as CasesResponse;
    return { ok: true, status: response.status, data };
  } catch (error) {
    return {
      ok: false,
      status: 503,
      error:
        error instanceof Error
          ? `Backend no disponible (${error.message})`
          : "Backend no disponible al consultar casos.",
    };
  }
}

export async function fetchCasesFromClient(filters?: {
  dificultad?: string;
  estado?: string;
}): Promise<BackendResult<CasesResponse>> {
  const params = new URLSearchParams();
  if (filters?.dificultad) {
    params.set("dificultad", filters.dificultad);
  }
  if (filters?.estado) {
    params.set("estado", filters.estado);
  }
  const qs = params.toString();

  try {
    const response = await fetch(`/api/cases${qs ? `?${qs}` : ""}`, {
      cache: "no-store",
    });
    const text = await response.text();
    let payload: Record<string, unknown> | null = null;
    try {
      payload = text ? (JSON.parse(text) as Record<string, unknown>) : null;
    } catch {
      payload = null;
    }

    if (!response.ok) {
      const errorMessage =
        typeof payload?.error === "string"
          ? payload.error
          : typeof payload?.detail === "string"
            ? payload.detail
            : `Error al cargar expedientes (HTTP ${response.status}).`;
      return {
        ok: false,
        status: response.status,
        error: errorMessage,
      };
    }

    return {
      ok: true,
      status: response.status,
      data: payload as unknown as CasesResponse,
    };
  } catch (error) {
    return {
      ok: false,
      status: 503,
      error:
        error instanceof Error
          ? `No se pudo contactar la API (${error.message}).`
          : "No se pudo contactar la API.",
    };
  }
}

export async function fetchKnowledgeBaseFromClient(): Promise<
  BackendResult<KnowledgeBaseResponse>
> {
  try {
    const response = await fetch("/api/admin/knowledge-base", {
      cache: "no-store",
    });
    const text = await response.text();
    let payload: Record<string, unknown> | null = null;
    try {
      payload = text ? (JSON.parse(text) as Record<string, unknown>) : null;
    } catch {
      payload = null;
    }

    if (!response.ok) {
      const errorMessage =
        typeof payload?.detail === "string"
          ? payload.detail
          : `No fue posible consultar la base de conocimiento (HTTP ${response.status}).`;
      return { ok: false, status: response.status, error: errorMessage };
    }
    return {
      ok: true,
      status: response.status,
      data: payload as unknown as KnowledgeBaseResponse,
    };
  } catch (error) {
    return {
      ok: false,
      status: 503,
      error:
        error instanceof Error
          ? `No se pudo contactar la API (${error.message}).`
          : "No se pudo contactar la API para consultar la base de conocimiento.",
    };
  }
}

export async function createAdminSessionFromClient(
  username: string,
  password: string,
): Promise<BackendResult<AdminSessionResponse>> {
  try {
    const response = await fetch("/api/admin/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
      cache: "no-store",
    });
    const payload = (await response.json().catch(() => null)) as
      | { authenticated?: true; detail?: string }
      | null;
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        error:
          payload?.detail ??
          `No fue posible iniciar la sesión administrativa (HTTP ${response.status}).`,
      };
    }
    return {
      ok: true,
      status: response.status,
      data: { authenticated: true },
    };
  } catch (error) {
    return {
      ok: false,
      status: 503,
      error:
        error instanceof Error
          ? error.message
          : "No fue posible iniciar la sesión administrativa.",
    };
  }
}

export async function endAdminSessionFromClient(): Promise<void> {
  await fetch("/api/admin/session", { method: "DELETE", cache: "no-store" });
}

export async function fetchSessionDetail(
  sessionId: string
): Promise<BackendResult<SessionDetailResponse>> {
  try {
    const response = await fetch(
      `${getApiUrl()}/sessions/${encodeURIComponent(sessionId)}`,
      {
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      }
    );
    const text = await response.text();
    let payload: Record<string, unknown> | null = null;
    try {
      payload = text ? (JSON.parse(text) as Record<string, unknown>) : null;
    } catch {
      payload = null;
    }
    if (!response.ok) {
      const errorMessage =
        typeof payload?.detail === "string"
          ? payload.detail
          : `No fue posible cargar la sesión (HTTP ${response.status}).`;
      return {
        ok: false,
        status: response.status,
        error: errorMessage,
      };
    }
    return {
      ok: true,
      status: response.status,
      data: payload as unknown as SessionDetailResponse,
    };
  } catch (error) {
    return {
      ok: false,
      status: 503,
      error:
        error instanceof Error
          ? `Backend no disponible (${error.message})`
          : "Backend no disponible al consultar la sesión.",
    };
  }
}

export async function createSessionFromClient(payload: {
  case_id: string;
  difficulty: CaseDifficulty;
}): Promise<BackendResult<SessionDetailResponse>> {
  try {
    const response = await fetch("/api/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    const text = await response.text();
    let data: Record<string, unknown> | null = null;
    try {
      data = text ? (JSON.parse(text) as Record<string, unknown>) : null;
    } catch {
      data = null;
    }
    if (!response.ok) {
      const errorMessage =
        typeof data?.error === "string"
          ? data.error
          : typeof data?.detail === "string"
            ? data.detail
            : `No se pudo iniciar la sesión (HTTP ${response.status}).`;
      return {
        ok: false,
        status: response.status,
        error: errorMessage,
      };
    }
    return {
      ok: true,
      status: response.status,
      data: data as unknown as SessionDetailResponse,
    };
  } catch (error) {
    return {
      ok: false,
      status: 503,
      error:
        error instanceof Error
          ? `No se pudo contactar el servicio (${error.message}).`
          : "No se pudo contactar el servicio al crear la sesión.",
    };
  }
}

export async function fetchSessionFromClient(
  sessionId: string,
  options?: { signal?: AbortSignal }
): Promise<BackendResult<SessionDetailResponse>> {
  try {
    const response = await fetch(
      `/api/sessions/${encodeURIComponent(sessionId)}`,
      { cache: "no-store", signal: options?.signal }
    );
    const text = await response.text();
    let data: Record<string, unknown> | null = null;
    try {
      data = text ? (JSON.parse(text) as Record<string, unknown>) : null;
    } catch {
      data = null;
    }
    if (!response.ok) {
      const errorMessage =
        typeof data?.error === "string"
          ? data.error
          : typeof data?.detail === "string"
            ? data.detail
            : `No se pudo recuperar la sesión (HTTP ${response.status}).`;
      return {
        ok: false,
        status: response.status,
        error: errorMessage,
      };
    }
    return {
      ok: true,
      status: response.status,
      data: data as unknown as SessionDetailResponse,
    };
  } catch (error) {
    return {
      ok: false,
      status: 503,
      error:
        error instanceof Error
          ? `No se pudo contactar el servicio (${error.message}).`
          : "No se pudo contactar el servicio.",
    };
  }
}

export async function revealSessionActionFromClient(
  sessionId: string,
  payload: {
    action_type: ActionInputType;
    target_id: string;
    idempotency_key?: string;
  },
  options?: { signal?: AbortSignal }
): Promise<BackendResult<SessionActionExecutionResponse>> {
  try {
    const response = await fetch(
      `/api/sessions/${encodeURIComponent(sessionId)}/actions`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        cache: "no-store",
        signal: options?.signal,
      }
    );
    const text = await response.text();
    let data: Record<string, unknown> | null = null;
    try {
      data = text ? (JSON.parse(text) as Record<string, unknown>) : null;
    } catch {
      data = null;
    }
    if (!response.ok) {
      const errorMessage =
        typeof data?.error === "string"
          ? data.error
          : typeof data?.detail === "string"
            ? data.detail
            : `No se pudo revelar el elemento (HTTP ${response.status}).`;
      return {
        ok: false,
        status: response.status,
        error: errorMessage,
      };
    }
    return {
      ok: true,
      status: response.status,
      data: data as unknown as SessionActionExecutionResponse,
    };
  } catch (error) {
    return {
      ok: false,
      status: 503,
      error:
        error instanceof Error
          ? `No se pudo contactar el servicio (${error.message}).`
          : "No se pudo contactar el servicio al revelar el hallazgo.",
    };
  }
}

export async function requestSessionHintFromClient(
  sessionId: string,
  options: { idempotencyKey: string; signal?: AbortSignal }
): Promise<BackendResult<SessionHintResponse>> {
  try {
    const response = await fetch(
      `/api/sessions/${encodeURIComponent(sessionId)}/hint`,
      {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idempotency_key: options.idempotencyKey }),
        signal: options?.signal,
      }
    );
    const text = await response.text();
    let data: Record<string, unknown> | null = null;
    try {
      data = text ? (JSON.parse(text) as Record<string, unknown>) : null;
    } catch {
      data = null;
    }
    if (!response.ok) {
      const errorMessage =
        typeof data?.error === "string"
          ? data.error
          : typeof data?.detail === "string"
            ? data.detail
            : `No se pudo solicitar la pista (HTTP ${response.status}).`;
      return { ok: false, status: response.status, error: errorMessage };
    }
    return {
      ok: true,
      status: response.status,
      data: data as unknown as SessionHintResponse,
    };
  } catch (error) {
    return {
      ok: false,
      status: 503,
      error:
        error instanceof Error
          ? `No se pudo contactar el servicio (${error.message}).`
          : "No se pudo contactar el servicio al solicitar la pista.",
    };
  }
}

export async function fetchSessionsList(filters?: {
  case_id?: string;
  status?: SessionStatus;
}): Promise<BackendResult<SessionListResponse>> {
  const params = new URLSearchParams();
  if (filters?.case_id) {
    params.set("case_id", filters.case_id);
  }
  if (filters?.status) {
    params.set("status", filters.status);
  }
  const qs = params.toString();

  try {
    const response = await fetch(`${getApiUrl()}/sessions${qs ? `?${qs}` : ""}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    const text = await response.text();
    let payload: Record<string, unknown> | null = null;
    try {
      payload = text ? (JSON.parse(text) as Record<string, unknown>) : null;
    } catch {
      payload = null;
    }
    if (!response.ok) {
      const errorMessage =
        typeof payload?.detail === "string"
          ? payload.detail
          : `No fue posible obtener el historial (HTTP ${response.status}).`;
      return {
        ok: false,
        status: response.status,
        error: errorMessage,
      };
    }
    return {
      ok: true,
      status: response.status,
      data: payload as unknown as SessionListResponse,
    };
  } catch (error) {
    return {
      ok: false,
      status: 503,
      error:
        error instanceof Error
          ? `Backend no disponible (${error.message})`
          : "Backend no disponible al consultar el historial.",
    };
  }
}

export async function fetchSessionsListFromClient(
  filters?: { case_id?: string; status?: SessionStatus },
  options?: { signal?: AbortSignal }
): Promise<BackendResult<SessionListResponse>> {
  const params = new URLSearchParams();
  if (filters?.case_id) params.set("case_id", filters.case_id);
  if (filters?.status) params.set("status", filters.status);
  const qs = params.toString();

  try {
    const response = await fetch(`/api/sessions${qs ? `?${qs}` : ""}`, {
      cache: "no-store",
      signal: options?.signal,
    });
    const text = await response.text();
    let payload: Record<string, unknown> | null = null;
    try {
      payload = text ? (JSON.parse(text) as Record<string, unknown>) : null;
    } catch {
      payload = null;
    }
    if (!response.ok) {
      const errorMessage =
        typeof payload?.error === "string"
          ? payload.error
          : typeof payload?.detail === "string"
            ? payload.detail
            : `No fue posible obtener el historial (HTTP ${response.status}).`;
      return { ok: false, status: response.status, error: errorMessage };
    }
    return {
      ok: true,
      status: response.status,
      data: payload as unknown as SessionListResponse,
    };
  } catch (error) {
    return {
      ok: false,
      status: 503,
      error:
        error instanceof Error
          ? `Backend no disponible (${error.message})`
          : "Backend no disponible al consultar el historial.",
    };
  }
}

export async function fetchSessionReport(
  sessionId: string
): Promise<BackendResult<SessionReportResponse>> {
  try {
    const response = await fetch(
      `${getApiUrl()}/sessions/${encodeURIComponent(sessionId)}/report`,
      {
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      }
    );
    const text = await response.text();
    let payload: Record<string, unknown> | null = null;
    try {
      payload = text ? (JSON.parse(text) as Record<string, unknown>) : null;
    } catch {
      payload = null;
    }
    if (!response.ok) {
      const errorMessage =
        typeof payload?.detail === "string"
          ? payload.detail
          : `No fue posible obtener el informe (HTTP ${response.status}).`;
      return {
        ok: false,
        status: response.status,
        error: errorMessage,
      };
    }
    return {
      ok: true,
      status: response.status,
      data: payload as unknown as SessionReportResponse,
    };
  } catch (error) {
    return {
      ok: false,
      status: 503,
      error:
        error instanceof Error
          ? `Backend no disponible (${error.message})`
          : "Backend no disponible al consultar el informe.",
    };
  }
}

export async function finishSessionFromClient(
  sessionId: string,
  payload: {
    user_diagnosis: string;
    clinical_notes?: string;
    idempotency_key?: string;
  }
): Promise<BackendResult<FinishSessionResponse>> {
  try {
    const response = await fetch(
      `/api/sessions/${encodeURIComponent(sessionId)}/finish`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        cache: "no-store",
      }
    );
    const text = await response.text();
    let data: Record<string, unknown> | null = null;
    try {
      data = text ? (JSON.parse(text) as Record<string, unknown>) : null;
    } catch {
      data = null;
    }
    if (!response.ok) {
      const errorMessage =
        typeof data?.error === "string"
          ? data.error
          : typeof data?.detail === "string"
            ? data.detail
            : `No se pudo finalizar la sesión (HTTP ${response.status}).`;
      return {
        ok: false,
        status: response.status,
        error: errorMessage,
      };
    }
    return {
      ok: true,
      status: response.status,
      data: data as unknown as FinishSessionResponse,
    };
  } catch (error) {
    return {
      ok: false,
      status: 503,
      error:
        error instanceof Error
          ? `No se pudo contactar el servicio (${error.message}).`
          : "No se pudo contactar el servicio al finalizar la sesión.",
    };
  }
}

export async function fetchSessionActionsFromClient(
  sessionId: string
): Promise<BackendResult<SessionActionsListResponse>> {
  try {
    const response = await fetch(
      `/api/sessions/${encodeURIComponent(sessionId)}/actions`,
      { cache: "no-store" }
    );
    const text = await response.text();
    let data: Record<string, unknown> | null = null;
    try {
      data = text ? (JSON.parse(text) as Record<string, unknown>) : null;
    } catch {
      data = null;
    }
    if (!response.ok) {
      const errorMessage =
        typeof data?.error === "string"
          ? data.error
          : typeof data?.detail === "string"
            ? data.detail
            : `No se pudo recuperar la bitácora (HTTP ${response.status}).`;
      return {
        ok: false,
        status: response.status,
        error: errorMessage,
      };
    }
    return {
      ok: true,
      status: response.status,
      data: data as unknown as SessionActionsListResponse,
    };
  } catch (error) {
    return {
      ok: false,
      status: 503,
      error:
        error instanceof Error
          ? `No se pudo contactar el servicio (${error.message}).`
          : "No se pudo contactar el servicio al consultar la bitácora.",
    };
  }
}

export async function evaluatePrologCase(
  payload: EvaluarRequest
): Promise<BackendResult<EvaluarResponse>> {
  try {
    const response = await fetch(`${getApiUrl()}/api/prolog/evaluar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) {
      const detail = await response.text();
      return {
        ok: false,
        status: response.status,
        error: `FastAPI /api/prolog/evaluar respondió HTTP ${response.status}: ${detail}`,
      };
    }
    const data = (await response.json()) as EvaluarResponse;
    return { ok: true, status: response.status, data };
  } catch (error) {
    return {
      ok: false,
      status: 503,
      error:
        error instanceof Error
          ? error.message
          : "Error de red al consultar Prolog",
    };
  }
}
