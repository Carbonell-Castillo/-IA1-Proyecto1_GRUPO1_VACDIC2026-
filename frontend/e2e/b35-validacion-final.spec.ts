import fs from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

// Recorridos de la validación final (B35). Corren igual contra el stack local y contra la VM
// (E2E_BASE_URL); al terminar no dejan sesiones abiertas ni casos importados activos.
const ADMIN_TOKEN = process.env.E2E_ADMIN_TOKEN ?? "";
const RUN_ID = Date.now().toString(36);
const openSessions: string[] = [];
// Limpieza garantizada aunque la prueba falle a mitad de camino.
let importedCaseId: string | null = null;
let ownRoundId: string | null = null;

async function signInAsAdmin(page: Page) {
  expect(ADMIN_TOKEN.length).toBeGreaterThanOrEqual(32);
  await page.goto("/admin/casos");
  await page.getByLabel("Credencial administrativa").fill(ADMIN_TOKEN);
  const login = page.waitForResponse(
    (response) =>
      response.url().includes("/api/admin/session") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Ingresar" }).click();
  expect((await login).status()).toBe(200);
}

async function closeSession(request: APIRequestContext, sessionId: string) {
  const detail = await (await request.get(`/api/sessions/${sessionId}`)).json();
  if (detail.status !== "open") return;
  const response = await request.post(`/api/sessions/${sessionId}/finish`, {
    data: {
      user_diagnosis: detail.evaluacion_prolog[0]?.id ?? "dengue",
      idempotency_key: `b35-e2e:${sessionId}`,
    },
  });
  expect(response.ok()).toBeTruthy();
}

async function deactivateCase(page: Page, caseId: string) {
  await page.goto(`/admin/casos/${caseId}/editar`);
  if (await page.getByLabel("Credencial administrativa").isVisible()) {
    await signInAsAdmin(page);
    await page.goto(`/admin/casos/${caseId}/editar`);
  }
  const active = page.getByLabel("Caso activo en selector público");
  if (await active.isChecked()) {
    await active.uncheck();
    await page.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(page.getByRole("status")).toContainText("Cambios guardados en PostgreSQL");
  }
}

test.afterEach(async ({ page, request }) => {
  // Cada limpieza corre aunque falle la anterior.
  try {
    for (const sessionId of openSessions.splice(0)) {
      await closeSession(request, sessionId);
    }
  } finally {
    try {
      if (ownRoundId) await request.post(`/api/rounds/${ownRoundId}/finish`);
    } finally {
      ownRoundId = null;
      const caseId = importedCaseId;
      importedCaseId = null;
      if (caseId) await deactivateCase(page, caseId);
    }
  }
});

test("B35: importar, editar y reconsultar un caso desde administración", async ({
  page,
  request,
}) => {
  const caseId = `caso_b35_${RUN_ID}`;
  const editedTitle = `Caso B35 editado ${RUN_ID}`;
  await signInAsAdmin(page);

  // O10: importación desde la pantalla de administración.
  await page.goto("/admin/casos/importar");
  const source = await readFile(
    resolve(process.cwd(), "../backend/data/importacion/ejemplo-caso.json"),
    "utf8",
  );
  await page.locator("#admin-case-import-file").setInputFiles({
    name: `${caseId}.json`,
    mimeType: "application/json",
    buffer: Buffer.from(source.replace("caso_conjuntivitis_01", caseId)),
  });
  const imported = page.waitForResponse(
    (response) =>
      response.url().includes("/api/admin/cases/import") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Importar caso" }).click();
  expect((await imported).status()).toBe(201);
  importedCaseId = caseId;
  await expect(page.getByRole("status")).toContainText(caseId);

  // Edición persistida en PostgreSQL.
  await page.goto(`/admin/casos/${caseId}/editar`);
  await page.locator('[id="field-case.titulo"]').fill(editedTitle);
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByRole("status")).toContainText("Cambios guardados en PostgreSQL");

  // Reconsulta: la siguiente sesión usa el título editado y Prolog evalúa las candidatas importadas.
  const created = await request.post("/api/sessions", {
    data: { case_id: caseId, difficulty: "normal" },
  });
  expect(created.status()).toBe(201);
  const session = await created.json();
  openSessions.push(session.id);
  expect(session.case_title).toBe(editedTitle);
  expect(session.evaluacion_prolog.length).toBeGreaterThan(0);
  await page.goto(`/consulta/${session.id}`);
  await expect(page.getByText(editedTitle).first()).toBeVisible();
  await closeSession(request, session.id);

  // Se desactiva para no dejar el caso de prueba en el selector público.
  await deactivateCase(page, caseId);
  importedCaseId = null;
  await page.goto("/casos");
  await expect(page.getByText(editedTitle)).toHaveCount(0);
});

test("B35: ronda multicaso con informe, PDF, historial y estadísticas", async ({
  page,
  request,
}) => {
  // O11: ronda propia (sin tocar rondas de otras personas en la VM) y caso desde la pantalla.
  const createdRound = await request.post("/api/rounds");
  expect(createdRound.status()).toBe(201);
  const roundId = (await createdRound.json()).id as string;
  ownRoundId = roundId;
  await page.goto(`/multicaso?ronda=${roundId}`);
  await expect(page.getByTestId("multicaso-estado")).toHaveText("Abierta");
  const started = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/sessions" &&
      response.request().method() === "POST",
  );
  await page
    .getByTestId("multicaso-caso-caso_digestivo_01")
    .getByRole("button", { name: "Iniciar en la ronda" })
    .click();
  const startedResponse = await started;
  expect(startedResponse.status()).toBe(201);
  const sessionId = (await startedResponse.json()).id as string;
  openSessions.push(sessionId);
  await expect(page).toHaveURL(`/consulta/${sessionId}`);

  // Cierre desde la consulta con el diagnóstico de referencia.
  await page.getByRole("button", { name: "Finalizar y emitir diagnóstico" }).click();
  const finish = page.getByRole("dialog", { name: "Finalizar y emitir diagnóstico" });
  await finish.getByRole("radio", { name: /Intoxicación alimentaria/i }).check();
  await finish.getByRole("button", { name: "Confirmar cierre" }).click();
  await expect(page.getByText("Sesión cerrada y resolución guardada")).toBeVisible();

  // O08 y O06: informe con grafo clínico y exportación a PDF.
  await page.goto(`/consulta/${sessionId}/informe`);
  await expect(page.locator("#grafo-clinico")).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByTestId("download-report-pdf-button").click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/\.pdf$/i);
  const pdf = fs.readFileSync((await download.path())!);
  expect(pdf.subarray(0, 5).toString("ascii")).toBe("%PDF-");

  // O09: el historial muestra la sesión cerrada.
  const history = await (await request.get("/api/sessions?status=closed")).json();
  expect(history.items.some((item: { id: string }) => item.id === sessionId)).toBeTruthy();

  // Estadísticas de la ronda en pantalla y cierre de la ronda.
  await page.goto(`/multicaso?ronda=${roundId}`);
  const round = await (await request.get(`/api/rounds/${roundId}`)).json();
  expect(round.estadisticas.casos_resueltos).toBe(1);
  await expect(page.getByTestId("multicaso-stat-resueltos")).toHaveText("1 de 1");
  await expect(page.getByTestId(`multicaso-sesion-${sessionId}`)).toContainText(
    round.sesiones[0].case_title,
  );
  await page.getByRole("button", { name: "Cerrar ronda" }).click();
  await expect(page.getByTestId("multicaso-estado")).toHaveText("Cerrada");
  ownRoundId = null;
});
