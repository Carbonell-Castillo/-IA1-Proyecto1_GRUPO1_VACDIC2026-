import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

export const ADMIN_SESSION_COOKIE = "logic_detective_admin";
export const ADMIN_SESSION_MAX_AGE_SECONDS = 8 * 60 * 60;

// Credenciales exclusivas de la demo académica. Este módulo es server-only;
// nunca importar estos valores desde componentes cliente.
const DEMO_ADMIN_USERNAME = "jds.vela77@gmail.com";
const DEMO_ADMIN_PASSWORD = "Admin123!";

export function adminSessionCookieIsSecure(): boolean {
  const configured = process.env.ADMIN_COOKIE_SECURE?.toLowerCase();
  if (configured === "true") return true;
  if (configured === "false") return false;
  return process.env.NODE_ENV === "production";
}

export function configuredAdminApiToken(): string | null {
  const token = process.env.ADMIN_API_TOKEN;
  return token && Buffer.byteLength(token, "utf8") >= 32 ? token : null;
}

function matchesSecret(candidate: unknown, expected: string): boolean {
  if (typeof candidate !== "string") return false;
  const expectedBytes = Buffer.from(expected, "utf8");
  const candidateBytes = Buffer.from(candidate, "utf8");
  return (
    expectedBytes.length === candidateBytes.length &&
    timingSafeEqual(expectedBytes, candidateBytes)
  );
}

export function matchesDemoAdminCredentials(
  username: unknown,
  password: unknown,
): boolean {
  const usernameMatches = matchesSecret(username, DEMO_ADMIN_USERNAME);
  const passwordMatches = matchesSecret(password, DEMO_ADMIN_PASSWORD);
  return usernameMatches && passwordMatches;
}

export function createAdminSessionValue(now = Date.now()): string | null {
  const token = configuredAdminApiToken();
  if (!token) return null;
  const issuedAt = Math.floor(now / 1000).toString();
  const signature = createHmac("sha256", token)
    .update(`logic-detective-admin:${issuedAt}`)
    .digest("base64url");
  return `${issuedAt}.${signature}`;
}

export function hasValidAdminSession(
  value: string | undefined,
  now = Date.now(),
): boolean {
  const token = configuredAdminApiToken();
  if (!token || !value) return false;

  const [issuedAt, suppliedSignature, extra] = value.split(".");
  if (!issuedAt || !suppliedSignature || extra !== undefined || !/^\d+$/.test(issuedAt)) {
    return false;
  }

  const issuedAtSeconds = Number(issuedAt);
  const nowSeconds = Math.floor(now / 1000);
  if (
    !Number.isSafeInteger(issuedAtSeconds) ||
    issuedAtSeconds > nowSeconds + 60 ||
    nowSeconds - issuedAtSeconds > ADMIN_SESSION_MAX_AGE_SECONDS
  ) {
    return false;
  }

  const expectedSignature = createHmac("sha256", token)
    .update(`logic-detective-admin:${issuedAt}`)
    .digest();
  let suppliedBytes: Buffer;
  try {
    suppliedBytes = Buffer.from(suppliedSignature, "base64url");
  } catch {
    return false;
  }
  return (
    expectedSignature.length === suppliedBytes.length &&
    timingSafeEqual(expectedSignature, suppliedBytes)
  );
}
