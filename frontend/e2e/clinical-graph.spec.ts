import { expect, test, type Locator, type Page } from "@playwright/test";

test.describe.configure({ mode: "serial", retries: 0 });

function investigacion(page: Page): Locator {
  return page
    .locator("section")
    .filter({
      has: page.getByRole("heading", {
        name: "Investigación progresiva del expediente",
      }),
    });
}

async function revelar(page: Page, pestana: string, id: string) {
  const zona = investigacion(page);
  await zona.getByRole("tab", { name: new RegExp(pestana) }).click();
  await zona
    .getByText(id, { exact: true })
    .locator("xpath=ancestor::div[.//button][1]")
    .getByRole("button", { name: "Consultar" })
    .click();
  await expect(
    zona.locator("article").filter({ has: page.getByText(id, { exact: true }) })
  ).toBeVisible();
}

test("grafo clínico real en consulta e informe final: vacío, revelado progresivo I01 e inspección de enlaces", async ({
  page,
}) => {
  await page.goto("/casos");
  const digestivoCard = page
    .locator("article")
    .filter({ hasText: "caso_digestivo_01" })
    .first();

  await digestivoCard
    .getByRole("button", { name: /^(Configurar e Iniciar|Nuevo)$/ })
    .click();

  const startDialog = page.getByRole("dialog", {
    name: "Configurar e Iniciar Sesión",
  });
  await startDialog.getByRole("button", { name: "Iniciar Sesión" }).click();
  await expect(page).toHaveURL(/\/consulta\/[0-9a-f-]{36}$/);
  const sessionId = page.url().split("/").pop()!;

  const zona = investigacion(page);

  await test.step("estado vacío inicial al abrir la pestaña Grafo clínico", async () => {
    await zona.getByTestId("open-clinical-graph").click();
    await expect(page.getByTestId("clinical-graph-empty")).toBeVisible();
  });

  await test.step("revelar síntomas sin alarma genera nodos síntoma/enfermedad sin filtrar evidencia oculta", async () => {
    await revelar(page, "Síntomas", "ev_nauseas_intensas");
    await revelar(page, "Síntomas", "ev_vomitos_repetidos");
    await revelar(page, "Síntomas", "ev_inicio_subito_postprandial");
    await revelar(page, "Síntomas", "ev_colico_abdominal");

    await zona.getByTestId("open-clinical-graph").click();
    const graphPanel = page.getByTestId("clinical-graph-panel");
    await expect(graphPanel.getByTestId("clinical-graph-canvas")).toBeVisible();
    await expect(graphPanel).toContainText(/Síntomas:\s*[1-9]/);
    await expect(graphPanel).toContainText(/Enfermedades:\s*[1-9]/);
    await expect(graphPanel).toContainText(/Relaciones:\s*[1-9]/);

    const panelText = await graphPanel.innerText();
    expect(panelText).not.toContain("ev_dolor_epigastrico");
    expect(panelText).not.toContain("ev_panel_viral_gastrointestinal");
    expect(panelText).not.toContain("Dolor localizado en la parte superior del abdomen");
  });

  await test.step("cerrar caso e inspeccionar grafo completo de 3 capas en informe final", async () => {
    await page
      .getByRole("button", { name: "Finalizar y emitir diagnóstico" })
      .click();
    const finishDialog = page.getByRole("dialog", {
      name: "Finalizar y emitir diagnóstico",
    });
    await finishDialog
      .getByRole("radio", { name: /Intoxicación alimentaria/i })
      .check();
    await finishDialog.getByRole("button", { name: "Confirmar cierre" }).click();

    await expect(
      page.getByText("Sesión cerrada y resolución guardada")
    ).toBeVisible();
    await page.getByRole("link", { name: "Ver resolución completa" }).first().click();
    await expect(page).toHaveURL(`/consulta/${sessionId}/informe`);

    const reportGraphSection = page.locator("#grafo-clinico");
    const canvas = reportGraphSection.getByTestId("clinical-graph-canvas");
    await expect(canvas).toBeVisible();

    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThan(200);
    expect(box!.height).toBeGreaterThan(200);

    await expect(reportGraphSection).toContainText(/Síntomas:\s*[1-9]/);
    await expect(reportGraphSection).toContainText(/Enfermedades:\s*[1-9]/);
    await expect(reportGraphSection).toContainText(/Medicamentos:\s*[1-9]/);

    const firstEdgeButton = reportGraphSection
      .getByTestId("graph-edge-item")
      .first();
    await expect(firstEdgeButton).toBeVisible();
    await firstEdgeButton.click();

    const inspector = reportGraphSection.getByTestId("clinical-graph-inspector");
    await expect(inspector).toContainText(/Regla Prolog:/);
    await expect(inspector).toContainText(
      /Apoya diagnóstico|Descarta diagnóstico|Alarma clínica|Recomendado|Descartado por seguridad|Alternativa segura/
    );
  });
});

test("estados simulados de carga y error 503 con reintento en grafo clínico", async ({
  page,
}) => {
  await page.goto("/casos");
  const digestivoCard = page
    .locator("article")
    .filter({ hasText: "caso_digestivo_01" })
    .first();

  await digestivoCard
    .getByRole("button", { name: /^(Configurar e Iniciar|Nuevo)$/ })
    .click();

  const startDialog = page.getByRole("dialog", {
    name: "Configurar e Iniciar Sesión",
  });
  await startDialog.getByRole("button", { name: "Iniciar Sesión" }).click();
  await expect(page).toHaveURL(/\/consulta\/[0-9a-f-]{36}$/);
  const sessionId = page.url().split("/").pop()!;

  const zona = investigacion(page);

  try {
    await test.step("estado simulado de carga antes de renderizar respuesta", async () => {
      const graphRoutePattern = `**/api/sessions/${sessionId}/graph`;
      await page.route(graphRoutePattern, async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 900));
        await route.continue();
      });

      await zona.getByTestId("open-clinical-graph").click();
      await expect(page.getByTestId("clinical-graph-loading")).toBeVisible();
      await expect(page.getByTestId("clinical-graph-empty")).toBeVisible();
      await page.unroute(graphRoutePattern);
    });

    await test.step("estado simulado 503 muestra alerta y recupera al pulsar Reintentar", async () => {
      const graphRoutePattern = `**/api/sessions/${sessionId}/graph`;
      await page.route(graphRoutePattern, async (route) => {
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({
            error: "Servicio simulado no disponible al construir el grafo clínico.",
          }),
        });
      });

      await page.getByRole("button", { name: "Recargar" }).click();
      const errorAlert = page.getByTestId("clinical-graph-error");
      await expect(errorAlert).toBeVisible();
      await expect(errorAlert).toHaveAttribute("role", "alert");
      await expect(errorAlert).toContainText(
        "Servicio simulado no disponible al construir el grafo clínico."
      );

      await page.unroute(graphRoutePattern);
      await errorAlert.getByRole("button", { name: "Reintentar" }).click();
      await expect(page.getByTestId("clinical-graph-empty")).toBeVisible();
    });
  } finally {
    await page.request.post(`/api/sessions/${sessionId}/finish`, {
      data: {
        user_diagnosis: "intoxicacion_alimentaria",
        clinical_notes: "Cierre automático tras prueba E2E de estados simulados.",
      },
    });
  }
});
