import fs from "node:fs";
import { expect, test } from "@playwright/test";

test.describe.configure({ mode: "serial", retries: 0 });

test("descarga el informe PDF real y bloquea descargas inválidas ante error del servidor", async ({
  page,
}) => {
  // 1) Abrir caso_digestivo_01, cerrarlo y navegar al informe persistido
  await page.goto("/casos");
  const digestivoCard = page
    .locator("article")
    .filter({ hasText: "caso_digestivo_01" })
    .first();

  await digestivoCard
    .getByRole("button", { name: /^(Configurar e Iniciar|Nuevo)$/ })
    .click();

  const startDialog = page.getByRole("dialog", { name: "Configurar e Iniciar Sesión" });
  await startDialog.getByRole("button", { name: "Iniciar Sesión" }).click();
  await expect(page).toHaveURL(/\/consulta\/[0-9a-f-]{36}$/);
  const sessionId = page.url().split("/").pop()!;

  await page.getByRole("button", { name: "Finalizar y emitir diagnóstico" }).click();
  const finishDialog = page.getByRole("dialog", { name: "Finalizar y emitir diagnóstico" });
  await finishDialog.getByRole("radio").first().check();
  await finishDialog.getByRole("button", { name: "Confirmar cierre" }).click();

  await expect(page.getByText("Sesión cerrada y resolución guardada")).toBeVisible();
  await page.getByRole("link", { name: "Ver resolución completa" }).first().click();
  await expect(page).toHaveURL(`/consulta/${sessionId}/informe`);

  // 2) Pulsar "Descargar PDF" y validar firma binaria %PDF- y tamaño real
  const downloadButton = page.getByTestId("download-report-pdf-button");
  await expect(downloadButton).toBeVisible();

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    downloadButton.click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/\.pdf$/i);

  const filePath = await download.path();
  expect(filePath).toBeTruthy();
  const pdfBytes = fs.readFileSync(filePath!);
  expect(pdfBytes.byteLength).toBeGreaterThan(1500);
  expect(pdfBytes.subarray(0, 5).toString("ascii")).toBe("%PDF-");

  // 3) Informe inexistente en proxy BFF devuelve 404 JSON claro (no PDF)
  const missingResp = await page.request.get(
    "/api/sessions/00000000-0000-0000-0000-000000000000/report/pdf",
  );
  expect(missingResp.status()).toBe(404);
  expect(missingResp.headers()["content-type"]).toContain("application/json");
  const missingBody = await missingResp.json();
  expect(missingBody.detail).toBeTruthy();

  // 4) Error en la UI nunca dispara descarga y muestra alerta visible
  let unwantedDownload = false;
  page.on("download", () => {
    unwantedDownload = true;
  });

  await page.route(`**/api/sessions/${sessionId}/report/pdf`, async (route) => {
    await route.fulfill({
      status: 404,
      contentType: "application/json",
      body: JSON.stringify({ detail: "Informe no disponible para descarga en PDF." }),
    });
  });

  await downloadButton.click();
  const errorAlert = page.getByTestId("download-report-pdf-error");
  await expect(errorAlert).toBeVisible();
  await expect(errorAlert).toContainText("Informe no disponible para descarga en PDF.");
  expect(unwantedDownload).toBe(false);
});
