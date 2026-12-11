import { NextRequest, NextResponse } from "next/server";
import { getApiUrl } from "@/lib/backend";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string }> }
) {
  const { sessionId } = await context.params;
  try {
    const requestBody = await request.json().catch(() => ({}));
    const response = await fetch(
      `${getApiUrl()}/sessions/${encodeURIComponent(sessionId)}/hint`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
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
    return NextResponse.json(body, { status: response.status });
  } catch {
    return NextResponse.json(
      { error: "Servicio backend no disponible al solicitar la pista." },
      { status: 503 }
    );
  }
}
