import { expect, test, type APIRequestContext } from "@playwright/test";

const createdSessionIds: string[] = [];

async function createSession(
  request: APIRequestContext,
  difficulty: "facil" | "normal" | "dificil",
) {
  const response = await request.post("/api/sessions", {
    data: { case_id: "caso_fiebre_01", difficulty },
  });
  expect(response.status()).toBe(201);
  const session = (await response.json()) as { id: string };
  createdSessionIds.push(session.id);
  return session.id;
}

test.afterEach(async ({ request }) => {
  for (const sessionId of createdSessionIds.splice(0)) {
    const current = await request.get(`/api/sessions/${sessionId}`);
    if (!current.ok()) continue;
    const session = (await current.json()) as {
      status: string;
      evaluacion_prolog: Array<{ id: string }>;
    };
    if (session.status !== "open") continue;
    await request.post(`/api/sessions/${sessionId}/finish`, {
      data: {
        user_diagnosis: session.evaluacion_prolog[0]?.id ?? "dengue",
        idempotency_key: `e2e-cleanup:${sessionId}`,
      },
    });
  }
});

test("reintentar una respuesta perdida devuelve la misma pista y conserva su clave", async ({
  page,
  request,
}) => {
  const sessionId = await createSession(request, "normal");
  await page.addInitScript(() => {
    Object.defineProperty(globalThis.crypto, "randomUUID", {
      configurable: true,
      value: undefined,
    });
  });
  const requestKeys: string[] = [];
  let interceptedCount = 0;
  let savedResponse: unknown;

  await page.route(`**/api/sessions/${sessionId}/hint`, async (route) => {
    const body = route.request().postDataJSON() as {
      idempotency_key: string;
    };
    requestKeys.push(body.idempotency_key);

    if (interceptedCount++ === 0) {
      const backendResponse = await route.fetch();
      expect(backendResponse.ok()).toBeTruthy();
      savedResponse = await backendResponse.json();
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ error: "Respuesta temporalmente perdida." }),
      });
      return;
    }
    await route.continue();
  });

  await page.goto(`/consulta/${sessionId}`);
  await page.getByRole("button", { name: "Pedir pista" }).click();
  await expect(page.getByText("Respuesta temporalmente perdida.")).toBeVisible();

  const retryResponse = page.waitForResponse(
    (candidate) =>
      new URL(candidate.url()).pathname === `/api/sessions/${sessionId}/hint` &&
      candidate.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Pedir pista" }).click();
  const replay = await retryResponse;
  expect(replay.ok()).toBeTruthy();
  const replayData = await replay.json();

  expect(requestKeys).toHaveLength(2);
  expect(requestKeys[1]).toBe(requestKeys[0]);
  expect(requestKeys[0]).toMatch(/^[a-f0-9]{32}$/);
  expect(replayData).toEqual(savedResponse);
  expect(replayData.hints_used).toBe(1);
  expect(replayData.puntuacion.pistas).toBe(1);
  await expect(page.getByText("Pistas: 1/3 usadas · 2 pistas restantes")).toBeVisible();

  const detailResponse = await request.get(`/api/sessions/${sessionId}`);
  expect(detailResponse.ok()).toBeTruthy();
  const detail = await detailResponse.json();
  expect(detail.hints_used).toBe(1);
  expect(detail.puntuacion.pistas).toBe(1);
});

test("Difícil recupera tras recargar la respuesta perdida de su única pista", async ({
  page,
  request,
}) => {
  const sessionId = await createSession(request, "dificil");
  await page.addInitScript(() => {
    Object.defineProperty(globalThis.crypto, "randomUUID", {
      configurable: true,
      value: undefined,
    });
  });

  const requestKeys: string[] = [];
  let interceptedCount = 0;
  let savedResponse: unknown;
  await page.route(`**/api/sessions/${sessionId}/hint`, async (route) => {
    const body = route.request().postDataJSON() as {
      idempotency_key: string;
    };
    requestKeys.push(body.idempotency_key);

    if (interceptedCount++ === 0) {
      const backendResponse = await route.fetch();
      expect(backendResponse.ok()).toBeTruthy();
      savedResponse = await backendResponse.json();
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ error: "Respuesta temporalmente perdida." }),
      });
      return;
    }
    await route.continue();
  });

  await page.goto(`/consulta/${sessionId}`);
  await page.getByRole("button", { name: "Pedir pista" }).click();
  await expect(page.getByText("Respuesta temporalmente perdida.")).toBeVisible();
  await expect(page.getByText("Pistas: 0/1 usadas · 1 pista restante")).toBeVisible();
  expect(requestKeys[0]).toMatch(/^[a-f0-9]{32}$/);

  await page.reload();
  await expect(page.getByText("Pistas: 1/1 usadas · 0 pistas restantes")).toBeVisible();
  const askForHint = page.getByRole("button", { name: "Pedir pista" });
  await expect(askForHint).toBeEnabled();

  const retryResponse = page.waitForResponse(
    (candidate) =>
      new URL(candidate.url()).pathname === `/api/sessions/${sessionId}/hint` &&
      candidate.request().method() === "POST",
  );
  await askForHint.click();
  const replay = await retryResponse;
  expect(replay.ok()).toBeTruthy();
  expect(await replay.json()).toEqual(savedResponse);
  expect(requestKeys).toHaveLength(2);
  expect(requestKeys[1]).toBe(requestKeys[0]);

  await expect(page.getByText("Pista 1 · Cupo agotado · Quedan 0 pistas")).toBeVisible();
  await expect(askForHint).toBeDisabled();
  expect(interceptedCount).toBe(2);

  const detailResponse = await request.get(`/api/sessions/${sessionId}`);
  expect(detailResponse.ok()).toBeTruthy();
  const detail = await detailResponse.json();
  expect(detail.hints_used).toBe(1);
  expect(detail.puntuacion.pistas).toBe(1);
});

test("Normal progresa y conserva el contador sin revelar la acción sugerida", async ({
  page,
  request,
}) => {
  const sessionId = await createSession(request, "normal");
  await page.goto(`/consulta/${sessionId}`);

  const askForHint = async () => {
    const response = page.waitForResponse(
      (candidate) =>
        new URL(candidate.url()).pathname ===
          `/api/sessions/${sessionId}/hint` &&
        candidate.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Pedir pista" }).click();
    return (await response).json();
  };

  const first = await askForHint();
  expect(first).toMatchObject({
    estado_pista: "pista_disponible",
    tipo_pista: "orientacion",
    numero_pista: 1,
    hints_used: 1,
    hints_limit: 3,
    hints_remaining: 2,
  });
  await expect(page.getByText("Pista 1 · Quedan 2 pistas")).toBeVisible();
  await expect(
    page.getByText("Relaciona el motivo de consulta", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByText("Pistas: 1/3 usadas · 2 pistas restantes"),
  ).toBeVisible();

  await page.reload();
  await expect(
    page.getByText("Pistas: 1/3 usadas · 2 pistas restantes"),
  ).toBeVisible();

  const second = await askForHint();
  expect(second).toMatchObject({
    estado_pista: "pista_disponible",
    tipo_pista: "accion_sugerida",
    numero_pista: 2,
    hints_used: 2,
    hints_remaining: 1,
  });
  expect(second.accion_sugerida).toBeTruthy();
  await expect(page.getByText("Pista 2 · Queda 1 pista")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Solicitar esta acción" }),
  ).toBeVisible();
  await expect(
    page.getByText("Pistas: 2/3 usadas · 1 pista restante"),
  ).toBeVisible();

  const latest = await request.get(`/api/sessions/${sessionId}`);
  const detail = (await latest.json()) as {
    acciones_disponibles: Record<
      string,
      Array<{
        id: string;
        revelado: boolean;
        resultado?: unknown;
        valor_declarado?: unknown;
        texto?: unknown;
      }>
    >;
  };
  const targetId = second.accion_sugerida.target_id as string;
  const suggestedItem = Object.values(detail.acciones_disponibles)
    .flat()
    .find((item) => item.id === targetId);
  expect(suggestedItem).toBeDefined();
  expect(suggestedItem?.revelado).toBe(false);
  expect(suggestedItem).not.toHaveProperty("resultado");
  expect(suggestedItem).not.toHaveProperty("valor_declarado");
  expect(suggestedItem).not.toHaveProperty("texto");

  await page.reload();
  await expect(
    page.getByText("Pistas: 2/3 usadas · 1 pista restante"),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Pedir pista" })).toBeEnabled();
});

test("Difícil agota el cupo en su única pista y lo conserva al recargar", async ({
  page,
  request,
}) => {
  const sessionId = await createSession(request, "dificil");
  await page.goto(`/consulta/${sessionId}`);

  const response = page.waitForResponse(
    (candidate) =>
      new URL(candidate.url()).pathname === `/api/sessions/${sessionId}/hint` &&
      candidate.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Pedir pista" }).click();
  expect(await (await response).json()).toMatchObject({
    estado_pista: "pista_disponible",
    numero_pista: 1,
    hints_used: 1,
    hints_limit: 1,
    hints_remaining: 0,
  });
  await expect(
    page.getByText("Pista 1 · Cupo agotado · Quedan 0 pistas"),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Pedir pista" })).toBeDisabled();

  await page.reload();
  await expect(page.getByText("Pistas: 1/1 usadas · 0 pistas restantes")).toBeVisible();
  await expect(page.getByText("Agotaste el cupo de pistas de esta sesión.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Pedir pista" })).toBeDisabled();
});
