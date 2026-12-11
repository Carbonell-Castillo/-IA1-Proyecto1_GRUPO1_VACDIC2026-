import "server-only";

import { NextRequest, NextResponse } from "next/server";
import { getApiUrl } from "@/lib/backend";
import {
  ADMIN_SESSION_COOKIE,
  configuredAdminApiToken,
  hasValidAdminSession,
} from "@/lib/adminAuth";

export async function forwardAdminRequest(
  request: NextRequest,
  backendPath: string,
  options?: { method?: "GET" | "POST" | "PUT"; body?: string }
): Promise<NextResponse> {
  const token = configuredAdminApiToken();
  if (!token) {
    return NextResponse.json(
      { detail: "El acceso administrativo no está configurado en el servidor." },
      { status: 503 }
    );
  }

  const session = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  if (!hasValidAdminSession(session)) {
    return NextResponse.json(
      { detail: "Se requiere una sesión administrativa." },
      { status: 401 }
    );
  }

  const method = options?.method ?? request.method;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
  };
  if (options?.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  try {
    const response = await fetch(`${getApiUrl()}${backendPath}`, {
      method,
      headers,
      body: options?.body,
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    const text = await response.text();
    let payload: unknown = null;
    try {
      payload = text ? JSON.parse(text) : null;
    } catch {
      payload = null;
    }

    if (!response.ok) {
      return NextResponse.json(
        payload ?? { detail: `Error del backend (HTTP ${response.status}).` },
        { status: response.status >= 500 ? 503 : response.status }
      );
    }

    return NextResponse.json(payload, { status: response.status });
  } catch {
    return NextResponse.json(
      { detail: "Servicio backend no disponible al procesar la solicitud administrativa." },
      { status: 503 }
    );
  }
}
