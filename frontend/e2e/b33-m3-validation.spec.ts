import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { expect, test, type Page } from "@playwright/test";

const ADMIN_TOKEN = process.env.E2E_ADMIN_TOKEN ?? "";
const RUN_ID = Date.now().toString(36);

async function signInAsAdmin(page: Page) {
  expect(ADMIN_TOKEN.length).toBeGreaterThanOrEqual(32);
  await page.goto("/admin/casos");
  await page.getByLabel("Credencial administrativa").fill(ADMIN_TOKEN);
  const responsePromise = page.waitForResponse(
    (response) =>
      response.url().includes("/api/admin/session") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Ingresar" }).click();
  expect((await responsePromise).status()).toBe(200);
}

function investigation(page: Page) {
  return page
    .locator("section")
    .filter({
      has: page.getByRole("heading", {
        name: "Investigación progresiva del expediente",
      }),
    });
}

async function reveal(
  page: Page,
  sessionId: string,
  category: "declaracion" | "signo",
  tab: string,
  actionId: string,
) {
  const panel = investigation(page);
  await panel.getByRole("tab", { name: new RegExp(tab) }).click();
  const sessionResponse = await page.request.get(`/api/sessions/${sessionId}`);
  expect(sessionResponse.ok()).toBeTruthy();
  const session = await sessionResponse.json();
  const items = session.acciones_disponibles[category] as Array<{
    id: string;
    revelado: boolean;
  }>;
  const pendingItems = items.filter((item) => !item.revelado);
  const actionIndex = pendingItems.findIndex((item) => item.id === actionId);
  expect(actionIndex).toBeGreaterThanOrEqual(0);
  const actionButtons = panel.getByRole("button", { name: "Consultar" });
  await expect(actionButtons).toHaveCount(pendingItems.length);
  const responsePromise = page.waitForResponse(
    (response) =>
      response.url().includes("/api/sessions/") &&
      response.url().endsWith("/actions") &&
      response.request().method() === "POST",
  );
  await actionButtons.nth(actionIndex).click();
  expect((await responsePromise).status()).toBe(200);
}

test("B33: la consulta muestra la línea temporal y las contradicciones reveladas", async ({
  page,
}) => {
  let sessionId = "";
  try {
    await page.goto("/");
    const card = page
      .locator("article")
      .filter({ hasText: "caso_fiebre_01" })
      .first();
    await card
      .getByRole("button", { name: /^(Configurar e Iniciar|Nuevo)$/ })
      .click();
    const modal = page.getByRole("dialog", {
      name: "Configurar e Iniciar Sesión",
    });
    await modal.getByRole("button", { name: "Iniciar Sesión" }).click();
    await expect(page).toHaveURL(/\/consulta\/[0-9a-f-]{36}$/);
    sessionId = page.url().split("/").pop()!;

    await reveal(page, sessionId, "declaracion", "Declaraciones", "dec_niega_viaje");
    await reveal(page, sessionId, "declaracion", "Declaraciones", "dec_familiar_viaje");
    await reveal(page, sessionId, "declaracion", "Declaraciones", "dec_niega_fiebre_actual");
    await reveal(page, sessionId, "signo", "Signos", "ev_fiebre_alta");

    await investigation(page)
      .getByRole("tab", { name: /Línea temporal/ })
      .click();
    const timeline = page.getByRole("list", {
      name: "Línea temporal clínica",
    });
    await expect(timeline).toContainText(
      "El paciente niega haber salido de la ciudad",
    );
    await expect(timeline).toContainText(
      "Un acompañante familiar relata que viajaron juntos",
    );
    await expect(timeline).toContainText(
      "El paciente asegura no haber tenido fiebre alta",
    );
    await expect(timeline).toContainText(
      "Temperatura corporal elevada cuantificada",
    );

    const contradictions = page.getByRole("region", {
      name: "Contradicciones clínicas",
    });
    await expect(contradictions).toContainText("Declaración vs Declaración");
    await expect(contradictions).toContainText("Declaración vs Evidencia");
    await page.screenshot({
      path: resolve(
        process.cwd(),
        "../docs/evidencias/manual-web/18-linea-temporal-contradicciones.png",
      ),
      fullPage: true,
    });

    const closed = await page.request.post(`/api/sessions/${sessionId}/finish`, {
      data: { user_diagnosis: "dengue", clinical_notes: "Validación B33." },
    });
    expect(closed.status()).toBe(200);
  } finally {
    if (sessionId) {
      const session = await page.request.get(`/api/sessions/${sessionId}`, {
        timeout: 5_000,
      });
      if (session.ok() && (await session.json()).status === "open") {
        await page.request.post(`/api/sessions/${sessionId}/finish`, {
          timeout: 5_000,
          data: {
            user_diagnosis: "dengue",
            clinical_notes: "Limpieza de validación B33.",
          },
        });
      }
    }
  }
});

test("B33: crear y editar un caso conserva sus componentes y los sincroniza con Prolog", async ({
  page,
}) => {
  const caseId = `caso_b33_${RUN_ID}`;
  const candidateId = `hipotesis_b33_${RUN_ID}`;
  const evidenceId = `ev_sintoma_b33_${RUN_ID}`;
  const title = `Caso de prueba B33 ${RUN_ID}`;
  const updatedTitle = `Caso editado B33 ${RUN_ID}`;
  const updatedCandidate = `Hipótesis editada B33 ${RUN_ID}`;
  const updatedDescription = `Descripción editada de prueba ${RUN_ID}`;

  await signInAsAdmin(page);
  await page.goto("/admin/casos/nuevo");
  await page.locator('[id="field-case.id"]').fill(caseId);
  await page.locator('[id="field-case.titulo"]').fill(title);
  await page
    .locator('[id="field-case.motivo_consulta"]')
    .fill("Caso ficticio para verificar edición administrativa.");
  await page.locator('[id="field-patient.edad_anios"]').fill("24");
  await page.locator('[id="field-patient.peso_kg"]').fill("62");

  await page.getByRole("tab", { name: /Candidatas/ }).click();
  await page.locator('[id="field-candidates.0.id"]').fill(candidateId);
  await page
    .locator('[id="field-candidates.0.nombre"]')
    .fill(`Hipótesis inicial B33 ${RUN_ID}`);

  await page.getByRole("tab", { name: "Síntomas" }).click();
  await page.locator('[id="field-evidences.0.id"]').fill(evidenceId);
  await page
    .locator('[id="field-evidences.0.descripcion"]')
    .fill(`Descripción inicial de prueba ${RUN_ID}`);
  await page.getByRole("button", { name: "Crear caso clínico" }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/casos/${caseId}/editar\\?saved=1`));
  await expect(page.getByRole("status")).toContainText(
    "Expediente clínico creado y persistido en PostgreSQL.",
  );

  await page.getByRole("tab", { name: /Candidatas/ }).click();
  await page
    .locator('[id="field-candidates.0.nombre"]')
    .fill(updatedCandidate);
  await page.getByRole("tab", { name: "Síntomas" }).click();
  await page
    .locator('[id="field-evidences.0.descripcion"]')
    .fill(updatedDescription);
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Cambios guardados en PostgreSQL",
  );

  await page.getByRole("tab", { name: /Expediente y Paciente/ }).click();
  await page.locator('[id="field-case.titulo"]').fill(updatedTitle);
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Cambios guardados en PostgreSQL",
  );

  await page.reload();
  await expect(page.locator('[id="field-case.titulo"]')).toHaveValue(updatedTitle);
  await page.getByRole("tab", { name: /Candidatas/ }).click();
  await expect(page.locator('[id="field-candidates.0.nombre"]')).toHaveValue(
    updatedCandidate,
  );
  await page.getByRole("tab", { name: "Síntomas" }).click();
  await expect(
    page.locator('[id="field-evidences.0.descripcion"]'),
  ).toHaveValue(updatedDescription);
  await page.screenshot({
    path: resolve(
      process.cwd(),
      "../docs/evidencias/manual-web/19-caso-creado-editado.png",
    ),
    fullPage: true,
  });

  await page.goto("/admin/knowledge-base");
  const facts = page.locator("article").filter({ hasText: caseId });
  await expect(facts).toContainText(updatedTitle);
  await expect(facts).toContainText(candidateId);
  await expect(facts).toContainText(evidenceId);
  await page.screenshot({
    path: resolve(
      process.cwd(),
      "../docs/evidencias/manual-web/20-caso-reflejado-en-prolog.png",
    ),
    fullPage: true,
  });
});

test("B33: crear y editar un medicamento conserva datos y actualiza los hechos Prolog", async ({
  page,
}) => {
  const medicationId = `med_b33_prueba_${RUN_ID}`;
  const initialClass = `clase_b33_inicial_${RUN_ID}`;
  const updatedClass = `clase_b33_editada_${RUN_ID}`;
  const updatedName = `Medicamento ficticio editado ${RUN_ID}`;

  await signInAsAdmin(page);
  await page.goto("/admin/medicamentos/nuevo");
  await page.locator('[id="field-id"]').fill(medicationId);
  await page
    .locator('[id="field-nombre_comercial_o_generico"]')
    .fill(`Medicamento ficticio de prueba ${RUN_ID}`);
  await page.locator('[id="field-principio_activo"]').fill("principio_b33_prueba");
  await page.locator('[id="field-clase_farmacologica"]').fill(initialClass);
  await page
    .locator('[id="field-presentacion"]')
    .fill("Presentación de prueba sin dosis clínica");
  await page.getByRole("tab", { name: /Indicaciones y Seguridad Clínica/ }).click();
  await page.locator('[id="field-indicaciones.0"]').fill("faringitis_bacteriana");
  await page.getByRole("tab", { name: /Posología, Fuente y Vista Prolog/ }).click();
  await page
    .locator('[id="field-dosis_referencia.estado_verificacion"]')
    .fill("pendiente_revision");
  await page
    .locator('[id="field-dosis_referencia.nota_posologia"]')
    .fill("Dato de prueba pendiente de verificación.");
  await page
    .locator('[id="field-fuente_dailymed.seccion"]')
    .fill("Sección de fuente de prueba pendiente de completar.");
  await page.getByRole("button", { name: "Crear medicamento" }).click();
  await expect(page).toHaveURL(
    new RegExp(`/admin/medicamentos/${medicationId}/editar\\?saved=1`),
  );
  await expect(page.getByRole("status")).toContainText(
    "Medicamento registrado en PostgreSQL y sincronizado en SWI-Prolog.",
  );

  await page.getByRole("tab", { name: /Identificación y Presentación/ }).click();
  await page
    .locator('[id="field-nombre_comercial_o_generico"]')
    .fill(updatedName);
  await page.locator('[id="field-clase_farmacologica"]').fill(updatedClass);
  await page.getByRole("tab", { name: /Posología, Fuente y Vista Prolog/ }).click();
  await page
    .locator('[id="field-dosis_referencia.nota_posologia"]')
    .fill("Nota pendiente editada y persistida en prueba.");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Cambios guardados en PostgreSQL",
  );

  await page.reload();
  await expect(page.locator('[id="field-clase_farmacologica"]')).toHaveValue(
    updatedClass,
  );
  await page.getByRole("tab", { name: /Posología, Fuente y Vista Prolog/ }).click();
  await expect(
    page.locator('[id="field-dosis_referencia.nota_posologia"]'),
  ).toHaveValue("Nota pendiente editada y persistida en prueba.");

  await page.goto("/admin/knowledge-base");
  const facts = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Catálogo farmacéutico global" }) });
  await expect(facts).toContainText(medicationId);
  await expect(facts).toContainText(updatedName);
  await expect(facts).toContainText(`Clase: ${updatedClass}`);
  await page.screenshot({
    path: resolve(
      process.cwd(),
      "../docs/evidencias/manual-web/21-medicamento-reflejado-en-prolog.png",
    ),
    fullPage: true,
  });
});

test("O10: importar JSON y CSV desde administración y ver ambos casos en el catálogo", async ({
  page,
}) => {
  const jsonId = `caso_b33_import_json_${RUN_ID}`;
  const csvId = `caso_b33_import_csv_${RUN_ID}`;
  await signInAsAdmin(page);
  await page.goto("/admin/casos");
  await page.getByRole("link", { name: "Importar JSON o CSV" }).click();
  await expect(
    page.getByRole("heading", { name: "Importar un caso JSON o CSV" }),
  ).toBeVisible();

  const jsonPath = resolve(
    process.cwd(),
    "../backend/data/importacion/ejemplo-caso.json",
  );
  const jsonContents = (await readFile(jsonPath, "utf8")).replace(
    "caso_conjuntivitis_01",
    jsonId,
  );
  await page.locator("#admin-case-import-file").setInputFiles({
    name: `${jsonId}.json`,
    mimeType: "application/json",
    buffer: Buffer.from(jsonContents),
  });
  const jsonImport = page.waitForResponse(
    (response) =>
      response.url().includes("/api/admin/cases/import") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Importar caso" }).click();
  expect((await jsonImport).status()).toBe(201);
  await expect(page.getByRole("status")).toContainText(jsonId);

  const csvPath = resolve(
    process.cwd(),
    "../backend/data/importacion/ejemplo-caso.csv",
  );
  const csvContents = (await readFile(csvPath, "utf8")).replace(
    "caso_conjuntivitis_02",
    csvId,
  );
  await page.locator("#admin-case-import-file").setInputFiles({
    name: `${csvId}.csv`,
    mimeType: "text/csv",
    buffer: Buffer.from(csvContents),
  });
  const csvImport = page.waitForResponse(
    (response) =>
      response.url().includes("/api/admin/cases/import") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Importar caso" }).click();
  expect((await csvImport).status()).toBe(201);
  await expect(page.getByRole("status")).toContainText(csvId);

  await page.goto("/casos");
  await expect(page.getByText(jsonId, { exact: true })).toBeVisible();
  await expect(page.getByText(csvId, { exact: true })).toBeVisible();
  await page.screenshot({
    path: resolve(
      process.cwd(),
      "../docs/evidencias/manual-web/22-importacion-json-csv-catalogo.png",
    ),
    fullPage: true,
  });
});
