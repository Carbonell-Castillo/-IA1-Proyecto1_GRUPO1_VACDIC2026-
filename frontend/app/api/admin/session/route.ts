import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_MAX_AGE_SECONDS,
  adminSessionCookieIsSecure,
  configuredAdminApiToken,
  createAdminSessionValue,
  matchesDemoAdminCredentials,
} from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!configuredAdminApiToken()) {
    return NextResponse.json(
      { detail: "El acceso administrativo no está configurado en el servidor." },
      { status: 503 },
    );
  }

  let username: unknown;
  let password: unknown;
  try {
    const body = await request.json();
    username = body?.username;
    password = body?.password;
  } catch {
    return NextResponse.json({ detail: "Solicitud no válida." }, { status: 400 });
  }

  if (!matchesDemoAdminCredentials(username, password)) {
    return NextResponse.json(
      { detail: "El usuario o la contraseña no son válidos." },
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
    path: "/",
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
    path: "/",
    maxAge: 0,
  });
  // NextResponse agrupa cookies por nombre; agrega explícitamente la segunda
  // expiración para limpiar también el alcance `/api/admin` emitido por B19.
  response.headers.append(
    "Set-Cookie",
    `${ADMIN_SESSION_COOKIE}=; Path=/api/admin; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Strict${adminSessionCookieIsSecure() ? "; Secure" : ""}`,
  );
  return response;
}
