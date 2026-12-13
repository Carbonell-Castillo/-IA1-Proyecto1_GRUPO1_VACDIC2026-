import { expect, test } from "@playwright/test";
import {
  ADMIN_SESSION_COOKIE,
  DEMO_ADMIN_PASSWORD,
  DEMO_ADMIN_USERNAME,
  expiredAdminSessionValue,
  signInAsAdmin,
} from "./helpers/admin-session";

const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const COOKIE_DOMAIN = new URL(BASE_URL).hostname;

test("la consulta es pública y Administración queda bloqueada sin sesión", async ({
  page,
  request,
}) => {
  const casesResponse = await request.get("/api/cases");
  expect(casesResponse.ok()).toBeTruthy();
  await page.goto("/casos");
  await expect(
    page.getByRole("heading", { name: "Investiga expedientes clínicos paso a paso" }),
  ).toBeVisible();

  const opened = await request.post("/api/sessions", {
    data: { case_id: "caso_fiebre_01", difficulty: "normal" },
  });
  expect(opened.status()).toBe(201);
  const sessionId = (await opened.json()).id as string;
  try {
    const reveal = await request.post(`/api/sessions/${sessionId}/actions`, {
      data: { action_type: "revelar_evidencia", target_id: "ev_fiebre_alta" },
    });
    expect(reveal.ok()).toBeTruthy();
    const consultation = await request.get(`/api/sessions/${sessionId}`);
    expect(consultation.ok()).toBeTruthy();
    const consultationData = await consultation.json();
    expect(consultationData.status).toBe("open");
    await page.goto(`/consulta/${sessionId}`);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: consultationData.case_title,
      }),
    ).toBeVisible();
  } finally {
    const finish = await request.post(`/api/sessions/${sessionId}/finish`, {
      data: {
        user_diagnosis: "dengue",
        idempotency_key: `admin-auth-public:${sessionId}`,
      },
    });
    expect(finish.ok()).toBeTruthy();
  }

  const reportResponse = await request.get(
    `/api/sessions/${sessionId}/report`,
  );
  expect(reportResponse.ok()).toBeTruthy();
  const report = await reportResponse.json();
  await page.goto(`/consulta/${sessionId}/informe`);
  await expect(
    page.getByRole("heading", { level: 1, name: report.case_title }),
  ).toBeVisible();
  await page.goto("/historial");
  await expect(
    page.getByRole("heading", { name: "Historial de Casos y Resoluciones" }),
  ).toBeVisible();
  const historyReportLink = page.locator(
    `a[href="/consulta/${sessionId}/informe"]`,
  );
  await expect(historyReportLink).toBeVisible();
  await historyReportLink.click();
  await expect(page).toHaveURL(`/consulta/${sessionId}/informe`);
  await expect(
    page.getByRole("heading", { level: 1, name: report.case_title }),
  ).toBeVisible();

  for (const path of [
    "/api/admin/cases",
    "/api/admin/cases/test-case",
    "/api/admin/medications",
    "/api/admin/medications/test-medication",
    "/api/admin/knowledge-base",
  ]) {
    const response = await request.get(path);
    expect(response.status(), `${path} must require a session`).toBe(401);
  }
  const importResponse = await request.post("/api/admin/cases/import", {
    data: {},
  });
  expect(importResponse.status()).toBe(401);
  for (const [path, method] of [
    ["/api/admin/cases", "POST"],
    ["/api/admin/cases/test-case", "PUT"],
    ["/api/admin/medications", "POST"],
    ["/api/admin/medications/test-medication", "PUT"],
  ] as const) {
    const response = await request.fetch(path, { method, data: {} });
    expect(response.status(), `${method} ${path} must require a session`).toBe(401);
  }

  for (const route of [
    "/admin",
    "/admin/casos",
    "/admin/casos/nuevo",
    "/admin/casos/caso_fiebre_01/editar",
    "/admin/casos/importar",
    "/admin/medicamentos",
    "/admin/medicamentos/nuevo",
    "/admin/medicamentos/med_acetaminofen_500_tab/editar",
    "/admin/knowledge-base",
  ]) {
    await page.goto(route);
    await expect(
      page.getByRole("heading", { name: "Acceso administrativo" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Casos clínicos y pacientes" }),
    ).toHaveCount(0);
  }
});

test("rechaza credenciales incorrectas y cookies inválidas o vencidas", async ({
  page,
  request,
}) => {
  for (const credentials of [
    { username: DEMO_ADMIN_USERNAME, password: "incorrecta" },
    { username: "otro@example.test", password: DEMO_ADMIN_PASSWORD },
  ]) {
    const badLogin = await request.post("/api/admin/session", {
      data: credentials,
    });
    expect(badLogin.status()).toBe(401);
  }

  for (const value of ["tampered", expiredAdminSessionValue()]) {
    const response = await request.get("/api/admin/cases", {
      headers: { Cookie: `${ADMIN_SESSION_COOKIE}=${value}` },
    });
    expect(response.status()).toBe(401);

    await page.context().clearCookies();
    await page.context().addCookies([
      {
        name: ADMIN_SESSION_COOKIE,
        value,
        domain: COOKIE_DOMAIN,
        path: "/",
        httpOnly: true,
        sameSite: "Strict",
      },
    ]);
    await page.goto("/admin/casos");
    await expect(
      page.getByRole("heading", { name: "Acceso administrativo" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Casos clínicos y pacientes" }),
    ).toHaveCount(0);
  }
});

test("la sesión válida habilita el panel y las API administrativas; logout la revoca", async ({
  page,
  request,
}) => {
  await page.goto("/admin/casos");
  await signInAsAdmin(page);
  await expect(
    page.getByRole("heading", { name: "Casos clínicos y pacientes" }),
  ).toBeVisible();

  const cookies = await page.context().cookies(BASE_URL);
  const sessionCookie = cookies.find(
    (cookie) => cookie.name === ADMIN_SESSION_COOKIE,
  );
  expect(sessionCookie?.httpOnly).toBe(true);
  expect(sessionCookie?.path).toBe("/");
  expect(sessionCookie?.sameSite).toBe("Strict");
  expect(await page.evaluate(() => document.cookie)).not.toContain(
    ADMIN_SESSION_COOKIE,
  );

  // Simula el cookie con Path=/api/admin que emitía la protección B19 previa.
  await page.context().addCookies([
    {
      name: ADMIN_SESSION_COOKIE,
      value: "legacy-b19-cookie",
      domain: COOKIE_DOMAIN,
      path: "/api/admin",
      httpOnly: true,
      sameSite: "Strict",
    },
  ]);

  for (const path of [
    "/api/admin/cases",
    "/api/admin/medications",
    "/api/admin/knowledge-base",
  ]) {
    const response = await request.get(new URL(path, BASE_URL).toString(), {
      headers: { Cookie: `${ADMIN_SESSION_COOKIE}=${sessionCookie?.value}` },
    });
    expect(response.ok(), `${path} should accept the signed session`).toBeTruthy();
  }

  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/admin");
  await expect(
    page.getByRole("heading", { name: "Acceso administrativo" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Casos clínicos y pacientes" }),
  ).toHaveCount(0);
  const cookiesAfterLogout = await page.context().cookies();
  expect(
    cookiesAfterLogout.some((cookie) => cookie.name === ADMIN_SESSION_COOKIE),
  ).toBe(false);
  const deniedAfterLogout = await page.request.get("/api/admin/cases");
  expect(deniedAfterLogout.status()).toBe(401);
});
