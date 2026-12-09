import { NextRequest, NextResponse } from "next/server";
import { getApiUrl } from "@/lib/backend";

export const dynamic = "force-dynamic";

const ALLOWED_DIFFICULTIES = new Set(["facil", "normal", "dificil"]);
const ALLOWED_STATUSES = new Set(["sin_iniciar", "en_progreso", "resuelto"]);

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const dificultad = searchParams.get("dificultad")?.trim() || "";
  const estado = searchParams.get("estado")?.trim() || "";

  if (dificultad && !ALLOWED_DIFFICULTIES.has(dificultad)) {
    return NextResponse.json(
      { detail: "Parámetro 'dificultad' inválido." },
      { status: 422 }
    );
  }
  if (estado && !ALLOWED_STATUSES.has(estado)) {
    return NextResponse.json(
      { detail: "Parámetro 'estado' inválido." },
      { status: 422 }
    );
  }

  const upstreamParams = new URLSearchParams();
  if (dificultad) upstreamParams.set("dificultad", dificultad);
  if (estado) upstreamParams.set("estado", estado);
  const query = upstreamParams.toString();
  const url = `${getApiUrl()}/cases${query ? `?${query}` : ""}`;

  try {
    const response = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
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
        body ?? { error: `Error del backend (HTTP ${response.status})` },
        { status: response.status >= 500 ? 503 : response.status }
      );
    }
    return NextResponse.json(body, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Servicio backend no disponible al consultar casos." },
      { status: 503 }
    );
  }
}
