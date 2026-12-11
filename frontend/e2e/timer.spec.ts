import { expect, test } from "@playwright/test";

test.describe.configure({ mode: "serial", retries: 0 });

function parseTimerSeconds(text: string): number {
  const parts = text
    .trim()
    .split(":")
    .map((part) => Number.parseInt(part, 10));
  if (parts.some((n) => !Number.isFinite(n))) {
    throw new Error(`Formato de temporizador inesperado: ${text}`);
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  throw new Error(`Cantidad inesperada de segmentos en temporizador: ${text}`);
}

test("temporizador persistente sobrevive recarga abierta, congela al cerrar e independiza sesiones", async ({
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

  const modal1 = page.getByRole("dialog", { name: "Configurar e Iniciar Sesión" });
  await modal1.getByRole("button", { name: "Iniciar Sesión" }).click();
  await expect(page).toHaveURL(/\/consulta\/[0-9a-f-]{36}$/);
  const firstSessionId = page.url().split("/").pop()!;

  const timer = page.getByTestId("session-timer");
  const timerState = page.getByTestId("session-timer-status");
  await expect(timer).toBeVisible();
  await expect(timerState).toHaveText("Activo");

  // Esperar avance inicial del reloj con sesión abierta
  await expect(async () => {
    expect(parseTimerSeconds(await timer.innerText())).toBeGreaterThanOrEqual(2);
  }).toPass({ timeout: 6_000 });
  const beforeReloadSeconds = parseTimerSeconds(await timer.innerText());

  // Recargar mientras sigue abierta: conserva el tiempo del servidor y sigue avanzando
  await page.reload();
  await expect(timer).toBeVisible();
  await expect(timerState).toHaveText("Activo");
  const afterReloadSeconds = parseTimerSeconds(await timer.innerText());
  expect(afterReloadSeconds).toBeGreaterThanOrEqual(beforeReloadSeconds);

  await expect(async () => {
    expect(parseTimerSeconds(await timer.innerText())).toBeGreaterThanOrEqual(
      Math.max(afterReloadSeconds + 1, 4),
    );
  }).toPass({ timeout: 8_000 });

  // Cerrar la sesión y comprobar congelamiento inmediato
  await page.getByRole("button", { name: "Finalizar y emitir diagnóstico" }).click();
  const finishDialog = page.getByRole("dialog", { name: "Finalizar y emitir diagnóstico" });
  await finishDialog.getByRole("radio").first().check();
  await finishDialog.getByRole("button", { name: "Confirmar cierre" }).click();

  await expect(page.getByText("Sesión cerrada y resolución guardada")).toBeVisible();
  await expect(timerState).toHaveText("Congelado");
  const frozenText = (await timer.innerText()).trim();
  const frozenSeconds = parseTimerSeconds(frozenText);
  expect(frozenSeconds).toBeGreaterThanOrEqual(4);

  // Esperar y recargar ya cerrada: el reloj permanece congelado
  await page.waitForTimeout(2_100);
  await page.reload();
  await expect(timerState).toHaveText("Congelado");
  await expect(timer).toHaveText(frozenText);

  // El informe persistido muestra la misma duración congelada tras recargar
  await page.getByRole("link", { name: "Ver resolución completa" }).first().click();
  await expect(page).toHaveURL(`/consulta/${firstSessionId}/informe`);
  const reportDuration = page.getByTestId("report-duration");
  await expect(reportDuration).toHaveText(frozenText);
  await page.waitForTimeout(1_600);
  await page.reload();
  await expect(reportDuration).toHaveText(frozenText);

  // Volver a la consulta en modo lectura y confirmar el mismo valor congelado
  await page.goto(`/consulta/${firstSessionId}`);
  await expect(timerState).toHaveText("Congelado");
  await expect(timer).toHaveText(frozenText);

  // Abrir una segunda sesión del mismo caso: inicia su propio reloj independiente
  await page.goto("/casos");
  await page
    .locator("article")
    .filter({ hasText: "caso_digestivo_01" })
    .first()
    .getByRole("button", { name: /^(Configurar e Iniciar|Nuevo)$/ })
    .click();

  const modal2 = page.getByRole("dialog", { name: "Configurar e Iniciar Sesión" });
  await modal2.getByRole("button", { name: "Iniciar Sesión" }).click();
  await expect(page).toHaveURL(/\/consulta\/[0-9a-f-]{36}$/);
  const secondSessionId = page.url().split("/").pop()!;
  expect(secondSessionId).not.toBe(firstSessionId);

  await expect(timerState).toHaveText("Activo");
  const secondSeconds = parseTimerSeconds(await timer.innerText());
  expect(secondSeconds).toBeLessThan(frozenSeconds);
});
