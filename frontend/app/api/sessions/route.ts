import { NextRequest, NextResponse } from "next/server";
import { getApiUrl } from "@/lib/backend";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const forward = new URLSearchParams();
  const caseId = searchParams.get("case_id");
  const status = searchParams.get("status");
  if (caseId) {
    forward.set("case_id", caseId);
  }
  if (status) {
    forward.set("status", status);
  }
  const qs = forward.toString();

  try {
    const response = await fetch(
      `${getApiUrl()}/sessions${qs ? `?${qs}` : ""}`,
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
      { error: "Servicio backend no disponible al consultar el historial." },
      { status: 503 }
    );
  }
}

export async function POST(request: NextRequest) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { error: "JSON de solicitud inválido." },
      { status: 400 }
    );
  }

  try {
    const response = await fetch(`${getApiUrl()}/sessions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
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
    return NextResponse.json(
      { error: "Servicio backend no disponible al iniciar la sesión." },
      { status: 503 }
    );
  }
}
