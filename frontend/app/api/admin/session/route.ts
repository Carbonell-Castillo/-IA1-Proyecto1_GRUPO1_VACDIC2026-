import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_MAX_AGE_SECONDS,
  adminSessionCookieIsSecure,
  configuredAdminApiToken,
  createAdminSessionValue,
  matchesAdminApiToken,
} from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!configuredAdminApiToken()) {
    return NextResponse.json(
      { detail: "El acceso administrativo no está configurado en el servidor." },
      { status: 503 },
    );
  }

  let credential: unknown;
  try {
    credential = (await request.json())?.credential;
  } catch {
    return NextResponse.json({ detail: "Solicitud no válida." }, { status: 400 });
  }

  if (!matchesAdminApiToken(credential)) {
    return NextResponse.json(
      { detail: "La credencial administrativa no es válida." },
      { status: 401 },
    );
  }

  const value = createAdminSessionValue();
  if (!value) {
    return NextResponse.json(
      { detail: "El acceso administrativo no está configurado en el servidor." },
      { status: 503 },
    );
  }

  const response = NextResponse.json({ authenticated: true });
  response.cookies.set(ADMIN_SESSION_COOKIE, value, {
    httpOnly: true,
    secure: adminSessionCookieIsSecure(),
    sameSite: "strict",
    path: "/api/admin",
    maxAge: ADMIN_SESSION_MAX_AGE_SECONDS,
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ authenticated: false });
  response.cookies.set(ADMIN_SESSION_COOKIE, "", {
    httpOnly: true,
    secure: adminSessionCookieIsSecure(),
    sameSite: "strict",
    path: "/api/admin",
    maxAge: 0,
  });
  return response;
}
