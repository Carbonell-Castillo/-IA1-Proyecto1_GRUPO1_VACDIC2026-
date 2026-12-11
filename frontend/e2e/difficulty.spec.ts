import { expect, test, type Route } from "@playwright/test";

const CASE = {
  id: "caso_fiebre_01",
  titulo: "Fiebre aguda y dolor corporal tras viaje reciente",
  motivo_consulta:
    "Paciente adulto joven de 28 años que consulta por fiebre alta.",
  dificultad_sugerida: "basico",
  activo: true,
  estado: "sin_iniciar",
  active_session_id: null,
  last_closed_session_id: null,
};

async function fulfillCases(route: Route) {
  await route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ items: [CASE], total: 1 }),
  });
}

function expectSessionCreated(page: import("@playwright/test").Page) {
  return page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/sessions" &&
      response.request().method() === "POST",
  );
}

test("el nivel manual elegido sobrevive consulta y recarga", async ({ page }) => {
  await page.route("**/api/cases**", (route) => {
    const url = new URL(route.request().url());
    if (
      url.pathname === "/api/cases" &&
      url.searchParams.get("estado") === "sin_iniciar"
    ) {
      return fulfillCases(route);
    }
    return route.continue();
  });

  await page.goto("/casos");
  await page
    .getByRole("group", { name: "Filtrar por estado" })
    .getByRole("button", { name: "Sin iniciar" })
    .click();
  const caseCard = page.locator("article").filter({ hasText: CASE.id });
  await expect(caseCard).toBeVisible();
  await caseCard.getByRole("button", { name: "Configurar e Iniciar" }).click();

  const modal = page.getByRole("dialog", {
    name: "Configurar e Iniciar Sesión",
  });
  await expect(modal.getByRole("radio", { name: /Fácil/ })).toBeChecked();
  await modal.getByRole("radio", { name: /Difícil/ }).check();
  const sessionCreated = expectSessionCreated(page);
  await modal.getByRole("button", { name: "Iniciar Sesión" }).click();
  const createdResponse = await sessionCreated;
  expect(createdResponse.status()).toBe(201);
  const createdSession = await createdResponse.json();
  expect(createdSession).toMatchObject({
    case_id: CASE.id,
    difficulty: "dificil",
    hints_limit: 1,
  });

  await expect(page).toHaveURL(`/consulta/${createdSession.id}`);
  await expect(
    page.getByRole("heading", { level: 1, name: CASE.titulo }),
  ).toBeVisible();
  await expect(page.getByText("Dificultad: Difícil", { exact: true })).toBeVisible();
  await expect(page.getByText("Cupo sugerido: 1 pista", { exact: true })).toBeVisible();

  await page.reload();
  await expect(page.getByText("Dificultad: Difícil", { exact: true })).toBeVisible();
  await expect(page.getByText("Cupo sugerido: 1 pista", { exact: true })).toBeVisible();
});

test("el sorteo desde Inicio conserva la dificultad elegida en el modal", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Math.random = () => 0;
  });
  await page.route("**/api/cases**", (route) => {
    const url = new URL(route.request().url());
    if (
      url.pathname === "/api/cases" &&
      route.request().method() === "GET" &&
      !url.search
    ) {
      return fulfillCases(route);
    }
    return route.continue();
  });

  await page.goto("/");
  await page.getByTestId("home-random-case-button").click();
  const modal = page.getByRole("dialog", {
    name: "Configurar e Iniciar Sesión",
  });
  await expect(modal.getByRole("radio", { name: /Fácil/ })).toBeChecked();
  await modal.getByRole("radio", { name: /Normal/ }).check();
  const sessionCreated = expectSessionCreated(page);
  await modal.getByRole("button", { name: "Iniciar Sesión" }).click();
  const createdResponse = await sessionCreated;
  expect(createdResponse.status()).toBe(201);
  const createdSession = await createdResponse.json();
  expect(createdSession).toMatchObject({
    case_id: CASE.id,
    difficulty: "normal",
    hints_limit: 3,
  });

  await expect(page).toHaveURL(`/consulta/${createdSession.id}`);
  await expect(page.getByText("Dificultad: Normal", { exact: true })).toBeVisible();
  await expect(page.getByText("Cupo sugerido: 3 pistas", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Dificultad: Normal", { exact: true })).toBeVisible();
  await expect(page.getByText("Cupo sugerido: 3 pistas", { exact: true })).toBeVisible();
});
