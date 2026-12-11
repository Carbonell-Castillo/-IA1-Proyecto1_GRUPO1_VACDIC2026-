import { expect, test, type APIRequestContext, type Page, type Route } from "@playwright/test";

const createdSessionIds: string[] = [];
const noReportId = "f1000000-0000-4000-8000-000000000047";
const missingDataId = "f2000000-0000-4000-8000-000000000047";

async function createSession(
  request: APIRequestContext,
  difficulty: "facil" | "normal" | "dificil" = "normal"
) {
  const response = await request.post("/api/sessions", {
    data: { case_id: "caso_fiebre_01", difficulty },
  });
  expect(response.status()).toBe(201);
  const session = (await response.json()) as { id: string };
  createdSessionIds.push(session.id);
  return session.id;
}

async function closeSession(request: APIRequestContext, sessionId: string) {
  const detailResponse = await request.get(`/api/sessions/${sessionId}`);
  expect(detailResponse.ok()).toBeTruthy();
  const detail = await detailResponse.json();
  const response = await request.post(`/api/sessions/${sessionId}/finish`, {
    data: {
      user_diagnosis: detail.evaluacion_prolog[0]?.id ?? "dengue",
      idempotency_key: `history-e2e:${sessionId}`,
    },
  });
  expect(response.ok()).toBeTruthy();
}

test.afterEach(async ({ request }) => {
  for (const sessionId of createdSessionIds.splice(0)) {
    const current = await request.get(`/api/sessions/${sessionId}`);
    if (!current.ok()) continue;
    const detail = await current.json();
    if (detail.status === "open") {
      await closeSession(request, sessionId);
    }
  }
});

async function mockClosedSessions(page: Page, responseBody: unknown, options?: {
  status?: number;
  delayMs?: number;
}) {
  await page.route("**/api/sessions*", async (route: Route) => {
    const url = new URL(route.request().url());
    if (
      url.pathname !== "/api/sessions" ||
      route.request().method() !== "GET" ||
      url.searchParams.get("status") !== "closed"
    ) {
      await route.continue();
      return;
    }
    if (options?.delayMs) {
      await new Promise((resolve) => setTimeout(resolve, options.delayMs));
    }
    await route.fulfill({
      status: options?.status ?? 200,
      contentType: "application/json",
      body: JSON.stringify(responseBody),
    });
  });
}

test("historial excluye sesiones abiertas, ordena cierres y reabre el informe guardado", async ({
  page,
  request,
}) => {
  const openId = await createSession(request);
  const closedId = await createSession(request, "dificil");
  await closeSession(request, closedId);

  const sessionsResponse = await request.get("/api/sessions");
  expect(sessionsResponse.ok()).toBeTruthy();
  const sessions = (await sessionsResponse.json()).items as Array<{
    id: string;
    case_id: string;
    case_title: string;
    status: "open" | "closed";
    difficulty: string;
    started_at: string;
    finished_at: string | null;
    duration_seconds: number | null;
    actions_count: number;
    hints_used: number;
    hints_limit: number;
    has_report: boolean;
    user_diagnosis: string | null;
    user_diagnosis_name: string | null;
    engine_diagnosis: string | null;
    engine_diagnosis_name: string | null;
    outcome: string | null;
    clinical_notes: string | null;
    score: number | null;
  }>;
  const openItem = sessions.find((item) => item.id === openId);
  const closedItem = sessions.find((item) => item.id === closedId);
  expect(openItem?.status).toBe("open");
  expect(closedItem?.status).toBe("closed");
  const filteredResponse = await request.get("/api/sessions?status=closed");
  expect(filteredResponse.ok()).toBeTruthy();
  const filteredIds = ((await filteredResponse.json()).items as Array<{ id: string }>).map(
    (item) => item.id
  );
  expect(filteredIds).toContain(closedId);
  expect(filteredIds).not.toContain(openId);
  expect(sessions.map((item) => item.id)).toContain(openId);
  expect(sessions.map((item) => item.id)).toContain(closedId);

  const closedReportResponse = await request.get(
    `/api/sessions/${closedId}/report`
  );
  expect(closedReportResponse.ok()).toBeTruthy();
  const originalReport = await closedReportResponse.json();

  const newestClosed = {
    ...closedItem,
    case_title: "Caso cerrado con informe persistido",
    finished_at: "2026-12-10T21:00:00.000Z",
    duration_seconds: 0,
    score: 0,
  };
  const olderClosedWithoutReport = {
    ...closedItem,
    id: noReportId,
    case_title: "Caso cerrado sin informe",
    started_at: "2026-12-09T20:00:00.000Z",
    finished_at: "2026-12-09T21:00:00.000Z",
    duration_seconds: null,
    difficulty: "",
    has_report: false,
    score: null,
  };
  const closedWithMissingFields = {
    ...olderClosedWithoutReport,
    id: missingDataId,
    case_title: "Caso con datos opcionales ausentes",
    finished_at: null,
  };
  const openControl = {
    ...openItem,
    case_title: "Sesión abierta que debe excluirse",
    finished_at: null,
    has_report: false,
    score: null,
  };

  await mockClosedSessions(page, {
    items: [openControl, olderClosedWithoutReport, newestClosed, closedWithMissingFields],
    total: 4,
  });

  await page.goto("/historial");
  const rows = page.locator("article");
  await expect(rows).toHaveCount(3);
  await expect(page.getByText("Sesión abierta que debe excluirse")).toHaveCount(0);
  await expect(rows.nth(0).getByRole("heading", {
    name: "Caso cerrado con informe persistido",
  })).toBeVisible();
  await expect(rows.nth(1).getByRole("heading", {
    name: "Caso cerrado sin informe",
  })).toBeVisible();
  await expect(rows.nth(2).getByRole("heading", {
    name: "Caso con datos opcionales ausentes",
  })).toBeVisible();
  await expect(rows.nth(0)).toContainText("Puntaje: 0");
  await expect(rows.nth(0)).toContainText("Duración: 00:00");
  await expect(rows.nth(1)).toContainText("Duración: —");
  await expect(rows.nth(1)).toContainText("Puntaje: —");
  await expect(rows.nth(1)).toContainText("Cierre: 09/12/2026");
  await expect(rows.nth(1)).toContainText("15:00");
  await expect(rows.nth(1).getByText("Informe no disponible")).toBeVisible();
  await expect(rows.nth(1).getByRole("link")).toHaveCount(0);
  await expect(rows.nth(2)).toContainText("Cierre: — (GT)");

  await rows.nth(0).getByRole("link", { name: "Ver resolución" }).click();
  await expect(page).toHaveURL(`/consulta/${closedId}/informe`);
  await expect(page.getByText(`Sesión: ${closedId} · Informe: ${originalReport.report_id}`)).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(closedItem?.case_title ?? "");

  await page.reload();
  await expect(page.getByText(`Sesión: ${closedId} · Informe: ${originalReport.report_id}`)).toBeVisible();
  const reopenedReportResponse = await request.get(
    `/api/sessions/${closedId}/report`
  );
  expect(reopenedReportResponse.ok()).toBeTruthy();
  expect((await reopenedReportResponse.json()).report_id).toBe(originalReport.report_id);
  const currentSession = await request.get(`/api/sessions/${closedId}`);
  expect((await currentSession.json()).status).toBe("closed");
});

test("el historial vacío excluye una respuesta que solo contiene sesiones abiertas", async ({
  page,
  request,
}) => {
  const openId = await createSession(request);
  const response = await request.get("/api/sessions");
  const openItem = ((await response.json()).items as Array<Record<string, unknown>>).find(
    (item) => item.id === openId
  );
  expect(openItem).toBeDefined();

  await mockClosedSessions(page, { items: [openItem], total: 1 });
  await page.goto("/historial");
  await expect(page.getByRole("heading", { name: "Aún no hay casos resueltos" })).toBeVisible();
  await expect(page.getByText("Sesiones registradas")).toHaveCount(0);
});

test("el historial distingue carga y error de comunicación", async ({ page }) => {
  await mockClosedSessions(page, { items: [], total: 0 }, { delayMs: 300 });
  await page.goto("/historial");
  await expect(page.getByRole("status")).toContainText(
    "Cargando historial de casos resueltos"
  );
  await expect(page.getByRole("heading", { name: "Aún no hay casos resueltos" })).toBeVisible();

  await mockClosedSessions(
    page,
    { error: "Servicio de historial no disponible." },
    { status: 503 }
  );
  await page.reload();
  await expect(page.locator('section[role="alert"]')).toContainText(
    "Servicio de historial no disponible."
  );
  await expect(page.getByRole("heading", {
    name: "No se pudo recuperar el historial de sesiones",
  })).toBeVisible();
});

test("Reintentar vuelve a consultar y reemplaza el error sin recargar la página", async ({
  page,
}) => {
  let requestCount = 0;
  await page.route("**/api/sessions*", async (route) => {
    const url = new URL(route.request().url());
    if (
      url.pathname !== "/api/sessions" ||
      route.request().method() !== "GET" ||
      url.searchParams.get("status") !== "closed"
    ) {
      await route.continue();
      return;
    }

    requestCount += 1;
    if (requestCount === 1) {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ error: "Fallo temporal del historial." }),
      });
      return;
    }

    await new Promise((resolve) => setTimeout(resolve, 250));
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        total: 1,
        items: [
          {
            id: "f3000000-0000-4000-8000-000000000047",
            case_id: "caso_controlado",
            case_title: "Caso recuperado al reintentar",
            status: "closed",
            difficulty: "normal",
            started_at: "2026-12-10T20:00:00.000Z",
            finished_at: "2026-12-10T20:01:12.000Z",
            duration_seconds: 72,
            actions_count: 2,
            hints_used: 0,
            hints_limit: 3,
            has_report: false,
            user_diagnosis: null,
            user_diagnosis_name: null,
            engine_diagnosis: null,
            engine_diagnosis_name: null,
            outcome: null,
            clinical_notes: null,
            score: 0,
          },
        ],
      }),
    });
  });

  await page.goto("/historial");
  await expect(page.locator('section[role="alert"]')).toContainText(
    "Fallo temporal del historial."
  );
  const documentTimeOrigin = await page.evaluate(() => performance.timeOrigin);

  const retryResponse = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return (
      url.pathname === "/api/sessions" &&
      url.searchParams.get("status") === "closed" &&
      response.request().method() === "GET"
    );
  });
  await page.getByRole("button", { name: "Reintentar" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Cargando historial de casos resueltos"
  );
  const response = await retryResponse;

  expect(response.status()).toBe(200);
  expect(requestCount).toBe(2);
  await expect(
    page.getByRole("heading", { name: "Caso recuperado al reintentar" })
  ).toBeVisible();
  await expect(page.locator('section[role="alert"]')).toHaveCount(0);
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(documentTimeOrigin);
});
