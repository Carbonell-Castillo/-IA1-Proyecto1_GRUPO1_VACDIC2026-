import { NextResponse } from "next/server";
import { getApiUrl } from "@/lib/backend";

// Reenvía una petición de rondas a FastAPI y conserva su código de estado.
export async function forwardRounds(
  path: string,
  method: "GET" | "POST",
  unavailableMessage: string
): Promise<NextResponse> {
  try {
    const response = await fetch(`${getApiUrl()}/rounds${path}`, {
      method,
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    const text = await response.text();
    let body: unknown = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = null;
    }
    if (!response.ok) {
      return NextResponse.json(
        body ?? { error: `Error del backend (HTTP ${response.status}).` },
        { status: response.status >= 500 ? 503 : response.status }
      );
    }
    return NextResponse.json(body, { status: response.status });
  } catch {
    return NextResponse.json({ error: unavailableMessage }, { status: 503 });
  }
}
