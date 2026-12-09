export type CaseStatus = "sin_iniciar" | "en_progreso" | "resuelto";
export type DifficultyFilter = "facil" | "normal" | "dificil";
export type CaseDifficulty = DifficultyFilter;

export interface HealthResponse {
  status: string;
  database: string;
  prolog: string;
  alembic_revision: string | null;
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
