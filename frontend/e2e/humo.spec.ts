import { expect, test } from "@playwright/test";

// Humo del stack: Next.js -> FastAPI -> PostgreSQL / SWI-Prolog.

test("el inicio carga y los servicios reportan estado sano", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: "Razonamiento clínico verificable, paso a paso" }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Explorar casos" }).click();
  await expect(page).toHaveURL("/casos");
  await expect(page.getByRole("navigation", { name: "Navegación principal" })).toBeVisible();

  await page.getByRole("button", { name: "Sistema listo" }).click();
  await expect(
    page.getByRole("dialog", { name: "Estado técnico del motor clínico" }),
  ).toContainText("ok_logic_detective");
});

test("el catálogo lista el caso de fiebre cargado por el seed", async ({ page }) => {
  await page.goto("/casos");

  const listado = page.getByLabel("Listado de casos disponibles");
  await expect(
    listado.getByRole("heading", { name: "Fiebre aguda y dolor corporal tras viaje reciente" }),
  ).toBeVisible();
  await expect(listado).toContainText("caso_fiebre_01");
});

// Contrato de #5 por el proxy del frontend; caso_demo vive en contrato.pl.
test("la evidencia revelada cambia el resultado del motor", async ({ request }) => {
  const evaluar = (evidencias: { id: string; valor: string }[]) =>
    request.post("/api/demo-prolog", {
      data: {
        caso_id: "caso_demo",
        sesion_id: "e2e_humo",
        candidata_id: "enf_demo_a",
        evidencias_reveladas: evidencias,
      },
    });

  const sinEvidencia = await evaluar([]);
  expect(sinEvidencia.ok()).toBeTruthy();
  expect((await sinEvidencia.json()).data).toMatchObject({ estado: "evidencia_insuficiente" });

  const conDescarte = await evaluar([{ id: "ev_prueba_descarte", valor: "negativo" }]);
  expect(conDescarte.ok()).toBeTruthy();
  expect((await conDescarte.json()).data).toMatchObject({
    estado: "descartada",
    regla_id: "r_demo_excl_a",
  });
});
