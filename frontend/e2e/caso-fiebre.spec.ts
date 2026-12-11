import { expect, test, type Locator, type Page } from "@playwright/test";

// Recorrido del #15 (E01 del plan de pruebas) sobre caso_fiebre_01.
// Resultados esperados: docs/casos/caso-fiebre.md, sección 6.

const CASO = {
  id: "caso_fiebre_01",
  titulo: "Fiebre aguda y dolor corporal tras viaje reciente",
};

// Descripciones que solo deben llegar al navegador tras revelarse.
const OCULTO = {
  fiebre: "Temperatura corporal elevada",
  retroocular: "Dolor retroocular bilateral",
  viaje: "zona costera con transmisión endémica",
  ns1: "antígeno NS1 para virus dengue",
  alarma: "intenso y continuo a la palpación",
};

// La sesión se crea una vez; un reintento no partiría del mismo estado.
test.describe.configure({ mode: "serial", retries: 0 });

function investigacion(page: Page): Locator {
  return page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Investigación progresiva del expediente" }) });
}

function candidata(page: Page, nombre: string): Locator {
  return page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Hipótesis y Explicación (SWI-Prolog)" }) })
    .locator("article")
    .filter({ has: page.getByRole("heading", { level: 3, name: nombre, exact: true }) });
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
    zona.locator("article").filter({ has: page.getByText(id, { exact: true }) }),
  ).toBeVisible();
}

async function expectEstados(page: Page, esperado: Record<string, string>) {
  for (const [nombre, estado] of Object.entries(esperado)) {
    await expect(candidata(page, nombre).getByText(estado, { exact: true })).toBeVisible();
  }
}

test("caso de fiebre: abrir, revelar, registrar y cerrar", async ({ page }) => {
  let sesionId = "";
  const knowledgeBaseRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/admin/knowledge-base")) {
      knowledgeBaseRequests.push(request.url());
    }
  });

  await test.step("abrir caso_fiebre_01 desde el inicio (#12)", async () => {
    await page.goto("/");
    await page
      .locator("article")
      .filter({ hasText: CASO.id })
      .first()
      .getByRole("button", { name: /^(Configurar e Iniciar|Nuevo)$/ })
      .click();

    const modal = page.getByRole("dialog", { name: "Configurar e Iniciar Sesión" });
    await expect(modal.getByRole("radio", { name: /Fácil/ })).toBeChecked();
    await modal.getByRole("button", { name: "Iniciar Sesión" }).click();

    await expect(page).toHaveURL(/\/consulta\/[0-9a-f-]{36}$/);
    sesionId = page.url().split("/").pop()!;
    await expect(page.getByRole("heading", { level: 1, name: CASO.titulo })).toBeVisible();
    await expect(page.getByText("Abierta", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Base de conocimiento" }),
    ).toHaveCount(0);
  });

  await test.step("paso 0: sin evidencia oculta y todo en evidencia_insuficiente (#13)", async () => {
    const html = await page.content();
    for (const texto of Object.values(OCULTO)) expect(html).not.toContain(texto);

    await expectEstados(page, {
      Dengue: "Evidencia insuficiente",
      "Influenza estacional": "Evidencia insuficiente",
      "COVID-19": "Evidencia insuficiente",
      "Faringitis bacteriana (Estreptococo del grupo A)": "Evidencia insuficiente",
    });
    await expect(page.getByText("Aún no se han revelado hallazgos")).toBeVisible();
  });

  await test.step("las pistas orientan y luego sugieren una acción sin exponer el resultado (#18, #43)", async () => {
    const pedirPista = async () => {
      const hintResponse = page.waitForResponse(
        (response) =>
          response.url().includes(`/api/sessions/${sesionId}/hint`) &&
          response.request().method() === "POST",
      );
      await investigacion(page).getByRole("button", { name: "Pedir pista" }).click();
      const response = await hintResponse;
      expect(response.ok()).toBeTruthy();
      return response.json();
    };

    const primera = await pedirPista();
    expect(primera.tipo_pista).toBe("orientacion");
    expect(primera.numero_pista).toBe(1);
    expect(primera.hints_used).toBe(1);
    expect(primera.accion_sugerida).toBeNull();
    await expect(investigacion(page)).toContainText("Pista 1");

    const hint = await pedirPista();
    expect(hint.tipo_pista).toBe("accion_sugerida");
    expect(hint.numero_pista).toBe(2);
    expect(hint.hints_used).toBe(2);
    expect(hint.accion_sugerida.target_id).toBe(hint.objetivo_sugerido);
    expect(JSON.stringify(hint).toLowerCase()).not.toMatch(
      /positivo|negativo|dengue|influenza|covid/,
    );
    await expect(investigacion(page)).toContainText("Pedir pista");
    await expect(investigacion(page)).toContainText(
      hint.accion_sugerida.etiqueta_accion,
    );
    const html = await page.content();
    for (const texto of Object.values(OCULTO)) expect(html).not.toContain(texto);
  });

  await test.step("paso 1: la fiebre sola no basta", async () => {
    await revelar(page, "Signos", "ev_fiebre_alta");
    await expect(investigacion(page)).toContainText(OCULTO.fiebre);
    await expectEstados(page, { Dengue: "Evidencia insuficiente" });
    expect(await page.content()).not.toContain(OCULTO.ns1);
  });

  await test.step("paso 2: síntomas y viaje dejan a dengue compatible", async () => {
    await revelar(page, "Síntomas", "ev_dolor_retroocular");
    await revelar(page, "Síntomas", "ev_mialgias_artralgias");
    await revelar(page, "Signos", "ev_exantema_maculopapular");
    await revelar(page, "Antecedentes", "ant_viaje_zona_endemica");

    await expectEstados(page, {
      Dengue: "Compatible",
      "Influenza estacional": "Evidencia insuficiente",
    });
    await expect(candidata(page, "Dengue")).toContainText("r_comp_dengue_clinica");
  });

  await test.step("paso 3: pruebas negativas descartan las demás candidatas", async () => {
    await revelar(page, "Pruebas", "ev_prueba_rapida_influenza");
    await revelar(page, "Pruebas", "ev_prueba_rapida_covid");
    await revelar(page, "Pruebas", "ev_radt_estreptococo");

    await expectEstados(page, {
      Dengue: "Compatible",
      "Influenza estacional": "Descartada",
      "COVID-19": "Descartada",
      "Faringitis bacteriana (Estreptococo del grupo A)": "Descartada",
    });
  });

  await test.step("cada revelado queda en la bitácora en orden (#14)", async () => {
    const bitacora = page
      .locator("section")
      .filter({ has: page.getByRole("heading", { name: "Bitácora de hallazgos revelados" }) });
    await expect(bitacora).toContainText("8 registro(s)");
    await expect(bitacora.getByRole("listitem")).toHaveText([
      /#03.*ev_fiebre_alta/,
      /#04.*ev_dolor_retroocular/,
      /#05.*ev_mialgias_artralgias/,
      /#06.*ev_exantema_maculopapular/,
      /#07.*ant_viaje_zona_endemica/,
      /#08.*ev_prueba_rapida_influenza/,
      /#09.*ev_prueba_rapida_covid/,
      /#10.*ev_radt_estreptococo/,
    ]);
  });

  await test.step("cerrar la sesión con diagnóstico y congelar el temporizador (#14)", async () => {
    await page.getByRole("button", { name: "Finalizar y emitir diagnóstico" }).click();
    const cierre = page.getByRole("dialog", { name: "Finalizar y emitir diagnóstico" });
    await cierre.getByRole("radio", { name: /^Dengue/ }).check();
    await cierre.getByLabel("Nota clínica breve (opcional)").fill("Recorrido E2E #15");
    await cierre.getByRole("button", { name: "Confirmar cierre" }).click();

    await expect(page.getByText("Sesión cerrada y resolución guardada")).toBeVisible();
    await expect(page.getByText("Cerrada", { exact: true })).toBeVisible();
    await expect(page.getByText("Acierto", { exact: true })).toBeVisible();
    await expect(page.getByText(/Motor SWI-Prolog:\s*Dengue/)).toBeVisible();
    await expect(
      investigacion(page).getByRole("button", { name: "Bloqueado" }).first(),
    ).toBeDisabled();

    const reloj = page.getByText("Tiempo de sesión").locator("xpath=following-sibling::p[1]");
    const congelado = await reloj.innerText();
    await page.waitForTimeout(2_000);
    await expect(reloj).toHaveText(congelado);
  });

  await test.step("la resolución y el historial conservan el cierre (#14)", async () => {
    await page.getByRole("link", { name: "Ver resolución completa" }).first().click();
    await expect(page).toHaveURL(`/consulta/${sesionId}/informe`);
    await expect(page.getByText("Resolución inmutable")).toBeVisible();
    const bitacora = page
      .locator("section")
      .filter({ has: page.getByRole("heading", { name: "Bitácora cronológica congelada" }) });
    await expect(bitacora).toContainText("8 registro(s)");

    await page.goto("/historial");
    await expect(page.locator(`a[href="/consulta/${sesionId}/informe"]`)).toBeVisible();
    expect(knowledgeBaseRequests).toEqual([]);
  });
});

test("la pista de una declaración pendiente conserva texto neutral hasta revelarla", async ({ page }) => {
  const targetId = "dec_prueba_previa_negativa";
  const targetText =
    "El paciente refiere que ayer en una clínica particular le indicaron que su antígeno NS1 de dengue era negativo.";
  const created = await page.request.post("/api/sessions", {
    data: { case_id: CASO.id, difficulty: "normal" },
  });
  expect(created.ok()).toBeTruthy();
  const { id: sessionId } = await created.json();

  const initial = await page.request.get(`/api/sessions/${sessionId}`);
  expect(initial.ok()).toBeTruthy();
  const session = await initial.json();
  for (const items of Object.values(session.acciones_disponibles) as Array<
    Array<{ id: string; action_type: string; revelado: boolean }>
  >) {
    for (const item of items) {
      if (item.revelado || item.id === targetId) continue;
      const revealed = await page.request.post(
        `/api/sessions/${sessionId}/actions`,
        { data: { action_type: item.action_type, target_id: item.id } },
      );
      expect(revealed.ok()).toBeTruthy();
    }
  }

  await page.goto(`/consulta/${sessionId}`);
  const workspace = investigacion(page);
  await workspace.getByRole("tab", { name: /Declaraciones/ }).click();
  await expect(
    workspace.getByText("Interrogar al paciente sobre una prueba previa", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(workspace.getByText(targetId, { exact: true })).toHaveCount(0);
  await expect(workspace.getByText(targetText, { exact: true })).toHaveCount(0);

  await workspace.getByRole("button", { name: "Pedir pista" }).click();
  await expect(workspace.getByRole("status")).toContainText("Pista 1");
  await expect(workspace.getByRole("status")).not.toContainText(
    "Interrogar al paciente sobre una prueba previa",
  );
  await workspace.getByRole("button", { name: "Pedir pista" }).click();
  const hint = workspace.getByRole("status");
  await expect(hint).toContainText("Pista 2");
  await expect(hint).toContainText("Interrogar al paciente sobre una prueba previa");
  await expect(hint).not.toContainText(/negativa|negativo|NS1|dengue/i);
  await expect(workspace.getByText(targetId, { exact: true })).toHaveCount(0);
  await expect(workspace.getByText(targetText, { exact: true })).toHaveCount(0);

  await hint.getByRole("button", { name: "Solicitar esta acción" }).click();
  const revealedStatement = workspace
    .locator("article")
    .filter({ hasText: targetId });
  await expect(revealedStatement).toBeVisible();
  await expect(revealedStatement).toContainText(targetText);
  await expect(revealedStatement).toContainText("negativo");

  const finish = await page.request.post(`/api/sessions/${sessionId}/finish`, {
    data: {
      user_diagnosis: "dengue",
      idempotency_key: `e2e-cleanup:${sessionId}`,
    },
  });
  expect(finish.ok()).toBeTruthy();
});
