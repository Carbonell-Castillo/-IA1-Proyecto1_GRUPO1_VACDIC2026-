import { expect, test } from "@playwright/test";

test.describe.configure({ mode: "serial", retries: 0 });

test("el informe persistido no recomienda fármacos sin diagnóstico sustentado", async ({
  page,
  request,
}) => {
  for (const partial of [false, true]) {
    const created = await request.post("/api/sessions", {
      data: { case_id: "caso_respiratorio_01", difficulty: "normal" },
    });
    expect(created.status()).toBe(201);
    const sessionId = (await created.json()).id as string;

    if (partial) {
      const reveal = await request.post(`/api/sessions/${sessionId}/actions`, {
        data: {
          action_type: "revelar_evidencia",
          target_id: "ev_congestion_nasal",
        },
      });
      expect(reveal.ok()).toBeTruthy();
    }

    const finish = await request.post(`/api/sessions/${sessionId}/finish`, {
      data: {
        user_diagnosis: "sinusitis",
        idempotency_key: `pharmacy-evidence-e2e:${sessionId}`,
      },
    });
    expect(finish.ok()).toBeTruthy();
    const report = (await finish.json()).report;
    expect(report.diagnostico_prolog.estado_diagnostico).not.toBe(
      "confirmado_probable",
    );
    expect(report.farmacia.estado_farmacia).toBe("evidencia_insuficiente");
    expect(report.farmacia.recomendados).toEqual([]);
    expect(report.farmacia.alternativas).toEqual([]);

    const persisted = await request.get(`/api/sessions/${sessionId}/report`);
    expect(persisted.ok()).toBeTruthy();
    expect((await persisted.json()).farmacia).toEqual(report.farmacia);

    await page.goto(`/consulta/${sessionId}/informe`);
    await expect(page.getByText("Evidencia clínica insuficiente")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "No se emite recomendación terapéutica" }),
    ).toBeVisible();
    await expect(
      page.getByText(
        "La evidencia revelada en esta sesión no sustenta un diagnóstico para seleccionar tratamiento.",
      ),
    ).toBeVisible();
    await expect(
      page.getByText(
        "No se emitieron recomendaciones: los hallazgos revelados no sustentan una selección de tratamiento.",
      ),
    ).toBeVisible();
    const recommendations = page
      .getByRole("heading", { name: "Opciones seguras recomendadas" })
      .locator(
        "xpath=ancestor::div[.//h3[contains(., 'Opciones seguras recomendadas')]][1]",
      );
    await expect(recommendations.locator("article")).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: "Conducta terapéutica para Sinusitis" }),
    ).toHaveCount(0);

    await page.reload();
    await expect(page.getByText("Evidencia clínica insuficiente")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "No se emite recomendación terapéutica" }),
    ).toBeVisible();
  }
});
