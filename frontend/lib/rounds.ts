import type {
  BackendResult,
  CaseDifficulty,
  SessionDetailResponse,
  SessionStatus,
} from "@/lib/backend";

export type RoundOutcome =
  | "acierto"
  | "parcial"
  | "desacierto"
  | "evidencia_insuficiente";

export interface RoundSessionItem {
  id: string;
  case_id: string;
  case_title: string;
  status: SessionStatus;
  difficulty: CaseDifficulty;
  started_at: string;
  finished_at: string | null;
  duration_seconds: number | null;
  score: number | null;
  outcome: RoundOutcome | null;
}

export interface RoundStats {
  sesiones_total: number;
  sesiones_cerradas: number;
  sesiones_abiertas: number;
  casos_resueltos: number;
  aciertos: number;
  parciales: number;
  desaciertos: number;
  evidencia_insuficiente: number;
  precision_pct: number | null;
  duracion_total_segundos: number;
  duracion_promedio_segundos: number | null;
  puntaje_total: number;
  puntaje_promedio: number | null;
}

export interface RoundResponse {
  id: string;
  status: SessionStatus;
  created_at: string;
  sesiones: RoundSessionItem[];
  estadisticas: RoundStats;
}

export interface RoundListResponse {
  items: RoundResponse[];
  total: number;
}

async function requestJson<T>(
  url: string,
  init: RequestInit,
  fallbackError: string
): Promise<BackendResult<T>> {
  try {
    const response = await fetch(url, { cache: "no-store", ...init });
    const text = await response.text();
    let data: Record<string, unknown> | null = null;
    try {
      data = text ? (JSON.parse(text) as Record<string, unknown>) : null;
    } catch {
      data = null;
    }
    if (!response.ok) {
      const error =
        typeof data?.error === "string"
          ? data.error
          : typeof data?.detail === "string"
            ? data.detail
            : `${fallbackError} (HTTP ${response.status}).`;
      return { ok: false, status: response.status, error };
    }
    return { ok: true, status: response.status, data: data as unknown as T };
  } catch (error) {
    return {
      ok: false,
      status: 503,
      error:
        error instanceof Error
          ? `No se pudo contactar el servicio (${error.message}).`
          : `${fallbackError}.`,
    };
  }
}

export function fetchRoundsFromClient(): Promise<BackendResult<RoundListResponse>> {
  return requestJson("/api/rounds", {}, "No fue posible obtener las rondas");
}

export function fetchRoundFromClient(
  roundId: string
): Promise<BackendResult<RoundResponse>> {
  return requestJson(
    `/api/rounds/${encodeURIComponent(roundId)}`,
    {},
    "No fue posible obtener la ronda"
  );
}

export function createRoundFromClient(): Promise<BackendResult<RoundResponse>> {
  return requestJson("/api/rounds", { method: "POST" }, "No se pudo abrir la ronda");
}

export function finishRoundFromClient(
  roundId: string
): Promise<BackendResult<RoundResponse>> {
  return requestJson(
    `/api/rounds/${encodeURIComponent(roundId)}/finish`,
    { method: "POST" },
    "No se pudo cerrar la ronda"
  );
}

// Inicia una sesión dentro de la ronda; separado de createSessionFromClient para no tocar sesiones.
export function createRoundSessionFromClient(payload: {
  round_id: string;
  case_id: string;
  difficulty: CaseDifficulty;
}): Promise<BackendResult<SessionDetailResponse>> {
  return requestJson(
    "/api/sessions",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    "No se pudo iniciar el caso en la ronda"
  );
}
