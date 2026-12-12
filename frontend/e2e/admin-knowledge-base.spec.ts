import { expect, test } from "@playwright/test";
import { signInAsAdmin } from "./helpers/admin-session";

const CONTROL_ACCESO = "token_compartido";
const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3000";

test("Administración consulta los hechos activos agrupados por caso", async ({
  page,
}) => {
  const unauthorized = await page.request.get(
    new URL("/api/admin/knowledge-base", BASE_URL).toString(),
  );
  expect(unauthorized.status()).toBe(401);

  await page.goto("/admin");
  await expect(
    page.getByRole("heading", { name: "Acceso administrativo" }),
  ).toBeVisible();
  await expect(page.getByText("ev_fiebre_alta", { exact: true })).toHaveCount(0);
  await signInAsAdmin(page);
  const authorizedResponsePromise = page.waitForResponse(
    (response) =>
      response.url().includes("/api/admin/knowledge-base") &&
      response.request().method() === "GET",
  );
  await page.getByRole("link", { name: /Base de conocimiento/ }).click();
  const response = await authorizedResponsePromise;
  expect(response.ok()).toBeTruthy();
  expect((await authorizedResponsePromise).status()).toBe(200);
  const payload = await response.json();
  expect(payload.motor).toBe("swi_prolog");
  expect(payload.estado).toBe("ok");
  expect(payload.control_acceso).toBe(CONTROL_ACCESO);
  expect(payload.casos.length).toBeGreaterThan(0);

  await expect(
    page.getByRole("heading", { name: "Base de conocimiento", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("caso_fiebre_01", { exact: true })).toBeVisible();
  await expect(page.getByText("ev_fiebre_alta", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Catálogo farmacéutico global" }),
  ).toBeVisible();
  await expect(
    page.getByText("med_acetaminofen_500_tab", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Integrada", { exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.getByText(`Medicamentos (${payload.catalogo_farmacia.hechos.length})`, {
      exact: true,
    }),
  ).toBeVisible();

  const serialized = JSON.stringify(payload).toLowerCase();
  for (const omitted of [
    "resultado",
    "valor_declarado",
    "motivo_consulta",
    "edad_anios",
    "peso_kg",
  ]) {
    expect(serialized).not.toContain(omitted);
  }

  const authorizedDirect = await page.request.get(
    new URL("/api/admin/knowledge-base", BASE_URL).toString(),
  );
  expect(authorizedDirect.status()).toBe(200);
});

test("la vista informa cuando Prolog no tiene hechos activos", async ({ page }) => {
  await page.goto("/admin");
  await signInAsAdmin(page);
  await page.route("**/api/admin/knowledge-base", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        motor: "swi_prolog",
        estado: "sin_hechos",
        control_acceso: CONTROL_ACCESO,
        casos: [],
        catalogo_farmacia: { estado: "integrada", hechos: [] },
      }),
    }),
  );

  await page.goto("/admin/knowledge-base");
  await expect(
    page.getByText("No hay hechos activos cargados en SWI-Prolog."),
  ).toBeVisible();
});

test("la vista muestra error y permite reintentar", async ({ page }) => {
  await page.goto("/admin");
  await signInAsAdmin(page);
  await page.route("**/api/admin/knowledge-base", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ detail: "Motor temporalmente no disponible." }),
    }),
  );

  await page.goto("/admin/knowledge-base");
  await expect(page.locator('section[role="alert"]')).toContainText(
    "Motor temporalmente no disponible.",
  );
  await expect(
    page.getByRole("button", { name: "Reintentar" }),
  ).toBeVisible();
});
