import { expect, test } from "@playwright/test";

// O07: el informe muestra la dosis por peso y edad calculada por dosis.pl.
test("el informe muestra la dosis por peso y edad del medicamento recomendado", async ({
  page,
  request,
}) => {
  const created = await request.post("/api/sessions", {
    data: { case_id: "caso_fiebre_01", difficulty: "normal" },
  });
  expect(created.status()).toBe(201);
  const sessionId = (await created.json()).id as string;

  for (const [action_type, target_id] of [
    ["revelar_evidencia", "ev_fiebre_alta"],
    ["revelar_evidencia", "ev_dolor_retroocular"],
    ["revelar_evidencia", "ev_mialgias_artralgias"],
    ["revelar_antecedente", "ant_viaje_zona_endemica"],
    ["revelar_evidencia", "ev_ns1_dengue"],
  ]) {
    const reveal = await request.post(`/api/sessions/${sessionId}/actions`, {
      data: { action_type, target_id },
    });
    expect(reveal.ok()).toBeTruthy();
  }
  const finish = await request.post(`/api/sessions/${sessionId}/finish`, {
    data: { user_diagnosis: "dengue", idempotency_key: `dosis-e2e:${sessionId}` },
  });
  expect(finish.ok()).toBeTruthy();

  await page.goto(`/consulta/${sessionId}/informe`);
  const dose = page.getByTestId("dosis-calculada-med_acetaminofen_500_tab");
  await expect(dose).toContainText("Dosis por peso y edad:");
  await expect(dose).toContainText("1000 mg cada 6 h (máx. 3000 mg en 24 h)");
  await expect(dose).toContainText("r_dosis_estandar_adulto");
});
