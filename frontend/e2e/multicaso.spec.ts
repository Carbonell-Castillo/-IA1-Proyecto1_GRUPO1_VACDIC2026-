import { expect, test, type APIRequestContext } from "@playwright/test";

const createdSessionIds: string[] = [];

async function closeSession(request: APIRequestContext, sessionId: string) {
  const detail = await (await request.get(`/api/sessions/${sessionId}`)).json();
  const response = await request.post(`/api/sessions/${sessionId}/finish`, {
    data: {
      user_diagnosis: detail.evaluacion_prolog[0]?.id ?? "dengue",
      idempotency_key: `multicaso-e2e:${sessionId}`,
    },
  });
  expect(response.ok()).toBeTruthy();
}

// Deja la base sin sesiones abiertas para no alterar otros recorridos.
test.afterEach(async ({ request }) => {
  for (const sessionId of createdSessionIds.splice(0)) {
    const current = await request.get(`/api/sessions/${sessionId}`);
    if (current.ok() && (await current.json()).status === "open") {
      await closeSession(request, sessionId);
    }
  }
});

test("ronda multicaso: iniciar casos, ver estadísticas y cerrar la ronda", async ({
  page,
  request,
}) => {
  // Solo para CI (base limpia): parte sin ronda activa para probar el estado vacío.
  const previous = await (await request.get("/api/rounds")).json();
  for (const round of previous.items as Array<{ id: string; status: string }>) {
    if (round.status === "open") {
      await request.post(`/api/rounds/${round.id}/finish`);
    }
  }

  await page.goto("/multicaso");
  await expect(page.getByText("No hay una ronda multicaso abierta")).toBeVisible();
  await page.getByRole("button", { name: "Iniciar ronda" }).click();
  await expect(page).toHaveURL(/\/multicaso\?ronda=/);
  const roundId = new URL(page.url()).searchParams.get("ronda")!;
  await expect(page.getByTestId("multicaso-estado")).toHaveText("Abierta");
  await expect(page.getByText("Esta ronda todavía no tiene casos.")).toBeVisible();

  // Primer caso desde la pantalla: abre la consulta dentro de la ronda.
  await page
    .getByTestId("multicaso-caso-caso_fiebre_01")
    .getByRole("button", { name: "Iniciar en la ronda" })
    .click();
  await expect(page).toHaveURL(/\/consulta\/[0-9a-f-]+$/);
  const firstId = page.url().split("/consulta/")[1];
  createdSessionIds.push(firstId);
  const firstDetail = await (await request.get(`/api/sessions/${firstId}`)).json();
  expect(firstDetail.round_id).toBe(roundId);
  await closeSession(request, firstId);

  // Segundo caso con nivel difícil; queda abierto.
  await page.goto(`/multicaso?ronda=${roundId}`);
  const digestivo = page.getByTestId("multicaso-caso-caso_digestivo_01");
  await digestivo.getByRole("combobox").selectOption("dificil");
  await digestivo.getByRole("button", { name: "Iniciar en la ronda" }).click();
  await expect(page).toHaveURL(/\/consulta\/[0-9a-f-]+$/);
  const secondId = page.url().split("/consulta/")[1];
  createdSessionIds.push(secondId);

  await page.goto(`/multicaso?ronda=${roundId}`);
  const round = await (await request.get(`/api/rounds/${roundId}`)).json();
  expect(round.estadisticas.sesiones_total).toBe(2);
  expect(round.estadisticas.casos_resueltos).toBe(1);
  await expect(page.getByTestId("multicaso-stat-resueltos")).toHaveText("1 de 2");
  const precision = round.estadisticas.precision_pct as number;
  await expect(page.getByTestId("multicaso-stat-precision")).toHaveText(
    `${Number(precision.toFixed(2))} %`
  );
  await expect(page.getByTestId("multicaso-desglose")).toContainText("Abiertos 1");

  const firstRow = page.getByTestId(`multicaso-sesion-${firstId}`);
  await expect(firstRow.getByRole("link", { name: "Ver informe" })).toHaveAttribute(
    "href",
    `/consulta/${firstId}/informe`
  );
  const secondRow = page.getByTestId(`multicaso-sesion-${secondId}`);
  await expect(secondRow).toContainText("Difícil");
  await expect(secondRow.getByRole("link", { name: "Continuar" })).toBeVisible();

  // Cerrar la ronda impide agregar casos.
  await page.getByRole("button", { name: "Cerrar ronda" }).click();
  await expect(page.getByTestId("multicaso-estado")).toHaveText("Cerrada");
  await expect(page.getByText("Agregar un caso a la ronda")).toHaveCount(0);
  const rejected = await request.post("/api/sessions", {
    data: { case_id: "caso_fiebre_01", difficulty: "normal", round_id: roundId },
  });
  expect(rejected.status()).toBe(409);

  // El historial de rondas conserva la ronda cerrada.
  await expect(page.getByText(`Ronda ${roundId.slice(0, 8)}`).first()).toBeVisible();
});
