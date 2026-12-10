import { NextRequest, NextResponse } from "next/server";
import { getApiUrl } from "@/lib/backend";
import {
  ADMIN_SESSION_COOKIE,
  configuredAdminApiToken,
  hasValidAdminSession,
} from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const token = configuredAdminApiToken();
  if (!token) {
    return NextResponse.json(
      { detail: "El acceso administrativo no está configurado en el servidor." },
      { status: 503 },
    );
  }

  const session = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  if (!hasValidAdminSession(session)) {
    return NextResponse.json(
      { detail: "Se requiere una sesión administrativa." },
      { status: 401 },
    );
  }

  try {
    const response = await fetch(`${getApiUrl()}/admin/knowledge-base`, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
      headers: { Authorization: `Bearer ${token}` },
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
        body ?? { detail: `Error del backend (HTTP ${response.status}).` },
        { status: response.status >= 500 ? 503 : response.status },
      );
    }
    return NextResponse.json(body, { status: 200 });
  } catch {
    return NextResponse.json(
      { detail: "Servicio backend no disponible al consultar la base." },
      { status: 503 },
    );
  }
}
