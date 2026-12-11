import { expect, test, type Page, type Route } from "@playwright/test";
import { selectRandomItem } from "../lib/random-case";

const FEVER_CASE = {
  id: "caso_fiebre_01",
  titulo: "Fiebre aguda y dolor corporal tras viaje reciente",
  motivo_consulta:
    "Paciente adulto joven de 28 años que consulta por fiebre alta.",
  dificultad_sugerida: "basico",
  activo: true,
  estado: "sin_iniciar" as const,
  active_session_id: null,
  last_closed_session_id: null,
};

const RESPIRATORY_CASE = {
  id: "caso_respiratorio_01",
  titulo: "Congestión nasal persistente y dolor facial tras cuadro gripal",
  motivo_consulta:
    "Paciente adulto con tos persistente y dificultad respiratoria.",
  dificultad_sugerida: "intermedio",
  activo: true,
  estado: "sin_iniciar" as const,
  active_session_id: null,
  last_closed_session_id: null,
};

async function useControlledRandom(page: Page) {
  await page.addInitScript(() => {
    Math.random = () => 0.999;
  });
}

async function fulfillCases(route: Route, items: unknown[]) {
  await route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ items, total: items.length }),
  });
}

async function mockCatalogFetch(page: Page, items: unknown[]) {
  await page.route("**/api/cases**", (route) => {
    const url = new URL(route.request().url());
    if (
      url.pathname === "/api/cases" &&
      route.request().method() === "GET" &&
      !url.search
    ) {
      return fulfillCases(route, items);
    }
    return route.continue();
  });
}

test("elige uniformemente con un generador controlado", () => {
  const cases = ["primero", "segundo", "tercero"];

  expect(selectRandomItem(cases, () => 0)).toBe("primero");
  expect(selectRandomItem(cases, () => 0.5)).toBe("segundo");
  expect(selectRandomItem(cases, () => 0.999)).toBe("tercero");
  expect(selectRandomItem(["único"], () => 0.999)).toBe("único");
  expect(selectRandomItem([], () => 0.5)).toBeNull();
});

test("desde Inicio abre por el flujo habitual el caso sorteado", async ({
  page,
}) => {
  await useControlledRandom(page);
  await mockCatalogFetch(page, [FEVER_CASE, RESPIRATORY_CASE]);

  await page.goto("/");
  await page.getByTestId("home-random-case-button").click();

  const modal = page.getByRole("dialog", {
    name: "Configurar e Iniciar Sesión",
  });
  await expect(modal).toContainText(RESPIRATORY_CASE.id);
  await expect(modal).toContainText(RESPIRATORY_CASE.titulo);
  await modal.getByRole("button", { name: "Iniciar Sesión" }).click();

  await expect(page).toHaveURL(/\/consulta\/[0-9a-f-]{36}$/);
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: RESPIRATORY_CASE.titulo,
    }),
  ).toBeVisible();
});

test("desde Inicio reanuda el caso sorteado que ya tiene sesión", async ({
  page,
}) => {
  await useControlledRandom(page);
  const createdSession = await page.request.post("/api/sessions", {
    data: { case_id: FEVER_CASE.id, difficulty: "facil" },
  });
  expect(createdSession.ok()).toBeTruthy();
  const session = (await createdSession.json()) as { id: string };
  const inProgressCase = {
    ...FEVER_CASE,
    estado: "en_progreso" as const,
    active_session_id: session.id,
  };
  let browserSessionCreates = 0;
  page.on("request", (request) => {
    if (
      request.url().includes("/api/sessions") &&
      request.method() === "POST"
    ) {
      browserSessionCreates += 1;
    }
  });
  await mockCatalogFetch(page, [inProgressCase]);

  await page.goto("/");
  await page.getByTestId("home-random-case-button").click();

  await expect(page).toHaveURL(`/consulta/${session.id}`);
  await expect(
    page.getByRole("heading", { level: 1, name: FEVER_CASE.titulo }),
  ).toBeVisible();
  expect(browserSessionCreates).toBe(0);
});

test("usa los casos filtrados y abre la consulta por el flujo normal", async ({
  page,
}) => {
  await useControlledRandom(page);
  await page.route("**/api/cases**", (route) => {
    const url = new URL(route.request().url());
    if (
      url.pathname === "/api/cases" &&
      url.searchParams.get("estado") === "sin_iniciar" &&
      !url.searchParams.has("dificultad")
    ) {
      return fulfillCases(route, [FEVER_CASE, RESPIRATORY_CASE]);
    }
    return route.continue();
  });

  await page.goto("/casos");
  await page
    .getByRole("group", { name: "Filtrar por estado" })
    .getByRole("button", { name: "Sin iniciar" })
    .click();
  await expect(
    page.getByRole("region", { name: "Listado de casos disponibles" }),
  ).toContainText(FEVER_CASE.id);
  await expect(
    page.getByRole("region", { name: "Listado de casos disponibles" }),
  ).toContainText(RESPIRATORY_CASE.id);

  await page.getByTestId("random-case-button").click();
  const modal = page.getByRole("dialog", {
    name: "Configurar e Iniciar Sesión",
  });
  await expect(modal).toContainText(RESPIRATORY_CASE.id);
  await expect(modal).toContainText(RESPIRATORY_CASE.titulo);
  await modal.getByRole("button", { name: "Iniciar Sesión" }).click();

  await expect(page).toHaveURL(/\/consulta\/[0-9a-f-]{36}$/);
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: RESPIRATORY_CASE.titulo,
    }),
  ).toBeVisible();
});

test("elige el único caso de la dificultad activa", async ({ page }) => {
  await useControlledRandom(page);
  await page.route("**/api/cases**", (route) => {
    const url = new URL(route.request().url());
    if (
      url.pathname === "/api/cases" &&
      url.searchParams.get("dificultad") === "normal" &&
      !url.searchParams.has("estado")
    ) {
      return fulfillCases(route, [RESPIRATORY_CASE]);
    }
    return route.continue();
  });

  await page.goto("/casos");
  await page
    .getByRole("group", { name: "Filtrar por dificultad" })
    .getByRole("button", { name: "Normal" })
    .click();
  await expect(
    page.getByRole("region", { name: "Listado de casos disponibles" }),
  ).toContainText(RESPIRATORY_CASE.id);

  await page.getByTestId("random-case-button").click();
  await expect(
    page.getByRole("dialog", { name: "Configurar e Iniciar Sesión" }),
  ).toContainText(RESPIRATORY_CASE.id);
});

test("reanuda la sesión activa del caso elegido al azar", async ({ page }) => {
  const createdSession = await page.request.post("/api/sessions", {
    data: { case_id: FEVER_CASE.id, difficulty: "facil" },
  });
  expect(createdSession.ok()).toBeTruthy();
  const session = (await createdSession.json()) as { id: string };
  const inProgressCase = {
    ...FEVER_CASE,
    estado: "en_progreso" as const,
    active_session_id: session.id,
  };
  let browserSessionCreates = 0;
  page.on("request", (request) => {
    if (
      request.url().includes("/api/sessions") &&
      request.method() === "POST"
    ) {
      browserSessionCreates += 1;
    }
  });
  await page.route("**/api/cases**", (route) => {
    const url = new URL(route.request().url());
    if (
      url.pathname === "/api/cases" &&
      url.searchParams.get("estado") === "en_progreso" &&
      !url.searchParams.has("dificultad")
    ) {
      return fulfillCases(route, [inProgressCase]);
    }
    return route.continue();
  });

  await page.goto("/casos");
  await page
    .getByRole("group", { name: "Filtrar por estado" })
    .getByRole("button", { name: "En progreso" })
    .click();
  await page.getByTestId("random-case-button").click();

  await expect(page).toHaveURL(`/consulta/${session.id}`);
  await expect(
    page.getByRole("heading", { level: 1, name: FEVER_CASE.titulo }),
  ).toBeVisible();
  expect(browserSessionCreates).toBe(0);
});

test("no crea una sesión cuando los filtros no devuelven casos", async ({
  page,
}) => {
  let sessionCreateRequests = 0;
  page.on("request", (request) => {
    if (
      request.url().includes("/api/sessions") &&
      request.method() === "POST"
    ) {
      sessionCreateRequests += 1;
    }
  });
  await page.route("**/api/cases**", (route) => {
    const url = new URL(route.request().url());
    if (
      url.pathname === "/api/cases" &&
      url.searchParams.get("dificultad") === "dificil" &&
      !url.searchParams.has("estado")
    ) {
      return fulfillCases(route, []);
    }
    return route.continue();
  });

  await page.goto("/casos");
  await page
    .getByRole("group", { name: "Filtrar por dificultad" })
    .getByRole("button", { name: "Difícil" })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "No hay casos disponibles para esos filtros",
    }),
  ).toBeVisible();

  const randomButton = page.getByTestId("random-case-button");
  await expect(randomButton).toBeDisabled();
  await page.evaluate(() => {
    const button = document.querySelector<HTMLButtonElement>(
      '[data-testid="random-case-button"]',
    );
    if (!button) throw new Error("Falta el botón de selección aleatoria");
    button.disabled = false;
    button.click();
  });
  await expect(
    page.getByRole("dialog", { name: "Configurar e Iniciar Sesión" }),
  ).toHaveCount(0);
  expect(sessionCreateRequests).toBe(0);
});

test("si cambian los filtros rápido, descarta las respuestas anteriores", async ({
  page,
}) => {
  await useControlledRandom(page);
  const delayedResponses: Array<() => void> = [];
  const startedQueries = new Set<string>();
  await page.route("**/api/cases**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname !== "/api/cases" || !url.search) {
      await route.continue();
      return;
    }

    const difficulty = url.searchParams.get("dificultad");
    const status = url.searchParams.get("estado");
    const queryKey = `${difficulty ?? ""}:${status ?? ""}`;
    startedQueries.add(queryKey);

    if (difficulty === "normal" && status === "sin_iniciar") {
      await fulfillCases(route, [RESPIRATORY_CASE]);
      return;
    }

    await new Promise<void>((resolve) => delayedResponses.push(resolve));
    await fulfillCases(route, [FEVER_CASE]);
  });

  await page.goto("/casos");
  const staleResponses = [
    page.waitForResponse((response) => {
      const url = new URL(response.url());
      return (
        url.pathname === "/api/cases" &&
        url.searchParams.get("dificultad") === "facil" &&
        !url.searchParams.has("estado")
      );
    }),
    page.waitForResponse((response) => {
      const url = new URL(response.url());
      return (
        url.pathname === "/api/cases" &&
        url.searchParams.get("dificultad") === "normal" &&
        !url.searchParams.has("estado")
      );
    }),
  ];
  const difficultyFilters = page.getByRole("group", {
    name: "Filtrar por dificultad",
  });
  await difficultyFilters.getByRole("button", { name: "Fácil" }).click();
  await expect
    .poll(() => startedQueries.has("facil:"))
    .toBe(true);
  await difficultyFilters.getByRole("button", { name: "Normal" }).click();
  await expect
    .poll(() => startedQueries.has("normal:"))
    .toBe(true);
  await page
    .getByRole("group", { name: "Filtrar por estado" })
    .getByRole("button", { name: "Sin iniciar" })
    .click();
  await expect
    .poll(() => startedQueries.has("normal:sin_iniciar"))
    .toBe(true);
  await expect(
    page.getByRole("region", { name: "Listado de casos disponibles" }),
  ).toContainText(RESPIRATORY_CASE.id);

  for (const release of delayedResponses) release();
  await Promise.all(staleResponses);
  await expect(
    page.getByRole("region", { name: "Listado de casos disponibles" }),
  ).toContainText(RESPIRATORY_CASE.id);
  await expect(
    page.getByRole("region", { name: "Listado de casos disponibles" }),
  ).not.toContainText(FEVER_CASE.id);

  await page.getByTestId("random-case-button").click();
  await expect(
    page.getByRole("dialog", { name: "Configurar e Iniciar Sesión" }),
  ).toContainText(RESPIRATORY_CASE.id);
});
