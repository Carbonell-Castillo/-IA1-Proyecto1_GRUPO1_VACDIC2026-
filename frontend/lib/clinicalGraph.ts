export type ClinicalGraphNodeType = "enfermedad" | "sintoma" | "medicamento";

export interface ClinicalGraphNode {
  id: string;
  raw_id: string;
  type: ClinicalGraphNodeType;
  subtype: string;
  label: string;
  metadata: Record<string, unknown>;
}

export interface ClinicalGraphEdge {
  id: string;
  source: string;
  target: string;
  relation_type: string;
  relation_label: string;
  rule_id: string;
}

export interface ClinicalGraphMeta {
  session_id: string;
  case_id: string;
  case_title: string;
  status: "open" | "closed";
  revealed_count: number;
  includes_pharmacy: boolean;
  node_counts: Record<string, number>;
  edge_count: number;
  empty_reason?: string | null;
}

export interface SessionGraphResponse {
  nodes: ClinicalGraphNode[];
  edges: ClinicalGraphEdge[];
  meta: ClinicalGraphMeta;
}

export type FetchSessionGraphResult =
  | { ok: true; data: SessionGraphResponse }
  | { ok: false; status: number; error: string; aborted?: boolean };

function extractErrorDetail(payload: unknown, fallback: string): string {
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    if (typeof record.detail === "string" && record.detail.trim()) {
      return record.detail.trim();
    }
    if (typeof record.error === "string" && record.error.trim()) {
      return record.error.trim();
    }
  }
  return fallback;
}

export async function fetchSessionGraphFromClient(
  sessionId: string,
  signal?: AbortSignal
): Promise<FetchSessionGraphResult> {
  try {
    const response = await fetch(
      `/api/sessions/${encodeURIComponent(sessionId)}/graph`,
      {
        method: "GET",
        cache: "no-store",
        signal,
      }
    );

    const text = await response.text();
    let payload: unknown = null;
    try {
      payload = text ? JSON.parse(text) : null;
    } catch {
      payload = null;
    }

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        error: extractErrorDetail(
          payload,
          `No se pudo cargar el grafo clínico (HTTP ${response.status}).`
        ),
      };
    }

    return {
      ok: true,
      data: payload as SessionGraphResponse,
    };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return {
        ok: false,
        status: 0,
        error: "Solicitud cancelada.",
        aborted: true,
      };
    }
    return {
      ok: false,
      status: 503,
      error: "No hay conexión con el backend para construir el grafo clínico.",
    };
  }
}
