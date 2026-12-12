export type AdminDifficulty = "basico" | "intermedio" | "dificil";
export type PatientSex = "masculino" | "femenino";
export type PregnancyStatus = "positivo" | "negativo" | "desconocido" | "no_aplica";
export type AdminEvidenceType = "sintoma" | "signo" | "prueba";
export type AdminEvidenceResult = "positivo" | "negativo" | "inconcluso";
export type AdminRiskValue = "positivo" | "negativo" | "desconocido";
export type AdminStatementSource = "paciente" | "familiar";
export type AdminStatementValue =
  | "positivo"
  | "negativo"
  | "desconocido"
  | "no_aplica";

export interface AdminCaseFieldIssue {
  field: string;
  message: string;
}

export interface AdminCaseCounts {
  candidates: number;
  sintomas: number;
  signos: number;
  pruebas: number;
  evidences: number;
  risk_factors: number;
  statements: number;
}

export interface AdminPatientSummary {
  id: string;
  edad_anios: number | string;
  peso_kg: number | string;
  sexo: string;
  embarazo: string;
}

export interface AdminCaseSummaryItem {
  id: string;
  titulo: string;
  motivo_consulta: string;
  dificultad_sugerida: AdminDifficulty | string;
  activo: boolean;
  created_at: string;
  updated_at: string;
  patient: AdminPatientSummary | null;
  counts: AdminCaseCounts;
  sessions_count: number;
  has_sessions: boolean;
}

export interface AdminCaseListResponse {
  items: AdminCaseSummaryItem[];
  total: number;
}

export interface AdminCaseInfo {
  id: string;
  titulo: string;
  motivo_consulta: string;
  dificultad_sugerida: AdminDifficulty;
  activo: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface AdminPatientRecord {
  id?: string | null;
  case_id?: string | null;
  edad_anios: number | string;
  peso_kg: number | string;
  sexo: PatientSex;
  embarazo: PregnancyStatus;
  alergias: Array<Record<string, unknown>>;
  enfermedades_cronicas: Array<Record<string, unknown>>;
  medicamentos_actuales: Array<Record<string, unknown>>;
}

export interface AdminCandidateRecord {
  id: string;
  nombre: string;
  complicaciones_asociadas: string[];
}

export interface AdminEvidenceRecord {
  id: string;
  tipo: AdminEvidenceType;
  descripcion: string;
  resultado: AdminEvidenceResult;
  valor_medido: string | null;
  unidad: string | null;
  dia_inicio: number | null;
  orden_temporal: number;
  visible_inicio: boolean;
  es_alarma: boolean;
}

export interface AdminRiskFactorRecord {
  id: string;
  categoria: string;
  descripcion: string;
  valor: AdminRiskValue;
  visible_inicio: boolean;
}

export interface AdminStatementRecord {
  id: string;
  fuente: AdminStatementSource;
  texto: string;
  momento_temporal: string | null;
  ref_concepto: string;
  valor_declarado: AdminStatementValue;
  visible_inicio: boolean;
}

export interface AdminCaseDetail {
  case: AdminCaseInfo;
  patient: AdminPatientRecord;
  candidates: AdminCandidateRecord[];
  evidences: AdminEvidenceRecord[];
  risk_factors: AdminRiskFactorRecord[];
  statements: AdminStatementRecord[];
  sessions_count: number;
  referenced_candidate_ids: string[];
  referenced_target_ids: string[];
}

export interface AdminCaseWritePayload {
  case: AdminCaseInfo;
  patient: AdminPatientRecord;
  candidates: AdminCandidateRecord[];
  evidences: AdminEvidenceRecord[];
  risk_factors: AdminRiskFactorRecord[];
  statements: AdminStatementRecord[];
}

export interface AdminCaseImportRequest {
  formato: "json" | "csv";
  contenido: string;
  nombre_archivo: string;
}

export interface AdminApiResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
  code?: string;
  retryable?: boolean;
  fieldErrors: Record<string, string>;
  errorsList: AdminCaseFieldIssue[];
}

function parseErrorsPayload(
  payload: Record<string, unknown> | null,
  fallbackMessage: string
): {
  error: string;
  fieldErrors: Record<string, string>;
  errorsList: AdminCaseFieldIssue[];
} {
  const fieldErrors: Record<string, string> = {};
  const errorsList: AdminCaseFieldIssue[] = [];

  if (payload && Array.isArray(payload.errors)) {
    for (const item of payload.errors) {
      if (
        item &&
        typeof item === "object" &&
        typeof (item as Record<string, unknown>).field === "string" &&
        typeof (item as Record<string, unknown>).message === "string"
      ) {
        const field = String((item as Record<string, unknown>).field);
        const message = String((item as Record<string, unknown>).message);
        if (!fieldErrors[field]) {
          fieldErrors[field] = message;
        }
        errorsList.push({ field, message });
      }
    }
  } else if (payload && Array.isArray(payload.detail)) {
    for (const item of payload.detail) {
      if (item && typeof item === "object") {
        const rec = item as Record<string, unknown>;
        const loc = Array.isArray(rec.loc)
          ? rec.loc.filter((part) => part !== "body").map(String)
          : [];
        const field = loc.length > 0 ? loc.join(".") : "case";
        const message =
          typeof rec.msg === "string" ? rec.msg : "Valor inválido en el campo.";
        if (!fieldErrors[field]) {
          fieldErrors[field] = message;
        }
        errorsList.push({ field, message });
      }
    }
  }

  const error =
    typeof payload?.detail === "string" ? payload.detail : fallbackMessage;
  return { error, fieldErrors, errorsList };
}

async function callAdminCasesApi<T>(
  url: string,
  options: RequestInit,
  fallbackError: string
): Promise<AdminApiResult<T>> {
  try {
    const response = await fetch(url, {
      ...options,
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
      const parsed = parseErrorsPayload(
        payload,
        `${fallbackError} (HTTP ${response.status}).`
      );
      return {
        ok: false,
        status: response.status,
        error: parsed.error,
        code: typeof payload?.code === "string" ? payload.code : undefined,
        retryable:
          typeof payload?.retryable === "boolean"
            ? payload.retryable
            : response.status === 503,
        fieldErrors: parsed.fieldErrors,
        errorsList: parsed.errorsList,
      };
    }

    return {
      ok: true,
      status: response.status,
      data: payload as unknown as T,
      fieldErrors: {},
      errorsList: [],
    };
  } catch (err) {
    return {
      ok: false,
      status: 503,
      error:
        err instanceof Error
          ? `No se pudo contactar el servicio (${err.message}).`
          : fallbackError,
      retryable: true,
      fieldErrors: {},
      errorsList: [],
    };
  }
}

export async function fetchAdminCasesFromClient(): Promise<
  AdminApiResult<AdminCaseListResponse>
> {
  return callAdminCasesApi<AdminCaseListResponse>(
    "/api/admin/cases",
    { method: "GET" },
    "No se pudo cargar el listado administrativo de casos."
  );
}

export async function fetchAdminCaseDetailFromClient(
  caseId: string
): Promise<AdminApiResult<AdminCaseDetail>> {
  return callAdminCasesApi<AdminCaseDetail>(
    `/api/admin/cases/${encodeURIComponent(caseId)}`,
    { method: "GET" },
    "No se pudo cargar el expediente clínico para edición."
  );
}

export async function createAdminCaseFromClient(
  payload: AdminCaseWritePayload
): Promise<AdminApiResult<AdminCaseDetail>> {
  return callAdminCasesApi<AdminCaseDetail>(
    "/api/admin/cases",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    "No se pudo crear el expediente clínico."
  );
}

export async function importAdminCaseFromClient(
  payload: AdminCaseImportRequest
): Promise<AdminApiResult<AdminCaseDetail>> {
  return callAdminCasesApi<AdminCaseDetail>(
    "/api/admin/cases/import",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    "No se pudo importar el expediente clínico."
  );
}

export async function updateAdminCaseFromClient(
  caseId: string,
  payload: AdminCaseWritePayload
): Promise<AdminApiResult<AdminCaseDetail>> {
  return callAdminCasesApi<AdminCaseDetail>(
    `/api/admin/cases/${encodeURIComponent(caseId)}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    "No se pudieron guardar los cambios del expediente."
  );
}
