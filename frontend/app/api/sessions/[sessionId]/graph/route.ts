import { NextRequest, NextResponse } from "next/server";
import { getApiUrl } from "@/lib/backend";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ sessionId: string }> }
) {
  const { sessionId } = await context.params;
  try {
    const response = await fetch(
      `${getApiUrl()}/sessions/${encodeURIComponent(sessionId)}/graph`,
      {
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      }
    );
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
    return NextResponse.json(body, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Servicio backend no disponible al consultar el grafo clínico." },
      { status: 503 }
    );
  }
}
