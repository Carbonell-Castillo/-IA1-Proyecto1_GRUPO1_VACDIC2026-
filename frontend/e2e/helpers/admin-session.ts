import { createHmac } from "node:crypto";
import { expect, type Page } from "@playwright/test";

// Solo se importa desde pruebas; no forma parte del bundle de la aplicación.
export const DEMO_ADMIN_USERNAME = "jds.vela77@gmail.com";
export const DEMO_ADMIN_PASSWORD = "Admin123!";
export const ADMIN_SESSION_COOKIE = "logic_detective_admin";
export const ADMIN_SESSION_MAX_AGE_SECONDS = 8 * 60 * 60;

export async function signInAsAdmin(page: Page) {
  await page.getByLabel("Usuario").fill(DEMO_ADMIN_USERNAME);
  await page.getByLabel("Contraseña").fill(DEMO_ADMIN_PASSWORD);
  const responsePromise = page.waitForResponse(
    (response) =>
      response.url().includes("/api/admin/session") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Ingresar" }).click();
  expect((await responsePromise).status()).toBe(200);
}

export function expiredAdminSessionValue(now = Date.now()): string {
  const token = process.env.E2E_ADMIN_TOKEN ?? "";
  if (Buffer.byteLength(token, "utf8") < 32) {
    throw new Error("E2E_ADMIN_TOKEN debe tener al menos 32 bytes para este test.");
  }
  const issuedAt = Math.floor(now / 1000) - ADMIN_SESSION_MAX_AGE_SECONDS - 1;
  const signature = createHmac("sha256", token)
    .update(`logic-detective-admin:${issuedAt}`)
    .digest("base64url");
  return `${issuedAt}.${signature}`;
}
