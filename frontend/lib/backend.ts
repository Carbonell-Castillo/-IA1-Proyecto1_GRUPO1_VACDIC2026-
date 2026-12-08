export interface HealthResponse {
  status: string;
  database: string;
  prolog: string;
  alembic_revision: string | null;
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
        error: `FastAPI /health respondió HTTP ${response.status}`,
      };
    }
    const data = (await response.json()) as HealthResponse;
    return { ok: true, data };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "No se pudo conectar con FastAPI",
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
        error: `FastAPI /api/prolog/evaluar respondió HTTP ${response.status}: ${detail}`,
      };
    }
    const data = (await response.json()) as EvaluarResponse;
    return { ok: true, data };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "Error de red al consultar Prolog",
    };
  }
}
