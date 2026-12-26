import { expect, test } from "@playwright/test";

test.describe("páginas públicas", () => {
  test("la portada muestra el mensaje principal y enlaces de acción", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("La música de tu evento");
    await expect(page.getByRole("link", { name: "Crear mi evento" })).toHaveAttribute("href", "/dashboard");
    await expect(page.getByRole("link", { name: "Abrir panel" })).toHaveAttribute("href", "/dashboard");
  });

  test("el acceso permite cambiar entre iniciar sesión y crear cuenta", async ({ page }) => {
    await page.goto("/login");
    await expect(page).toHaveTitle("Iniciar sesión | RequestLive");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Bienvenido de vuelta");
    const signupTab = page.getByRole("button", { name: "Crear cuenta" }).first();
    await signupTab.click();
    await expect(signupTab).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Crea tu cuenta de DJ");
    await expect(page.getByLabel("Correo electrónico")).toBeVisible();
    await expect(page.getByLabel("Contraseña")).toBeVisible();
  });

  test("el registro muestra que está cerrado cuando se agotan los lugares", async ({ page }) => {
    await page.route("**/api/auth/capacity", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ limit: 20, used: 20, remaining: 0, open: false }),
      });
    });
    await page.goto("/login");
    await page.getByRole("button", { name: "Crear cuenta" }).first().click();
    await expect(page.getByText(/Registro cerrado por ahora/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Registro cerrado" })).toBeDisabled();
  });

  test("el panel de superadmin exige una sesión iniciada", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Bienvenido de vuelta");
  });

  test("las respuestas incluyen cabeceras de seguridad y robots.txt bloquea rutas privadas", async ({ request }) => {
    const pageResponse = await request.get("/");
    expect(pageResponse.ok()).toBe(true);
    const headers = pageResponse.headers();
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["content-security-policy"]).toContain("https://*.itunes.apple.com");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");

    const robots = await request.get("/robots.txt");
    expect(robots.ok()).toBe(true);
    const body = await robots.text();
    expect(body).toContain("Disallow: /dashboard");
    expect(body).toContain("Disallow: /admin");
    expect(body).toContain("Disallow: /login");
    expect(body).toContain("Disallow: /api/");
  });

  test("la página de evento muestra el QR cuando existe un evento real", async ({ page }) => {
    const slug = process.env.E2E_EVENT_SLUG;
    test.skip(!slug, "Configura E2E_EVENT_SLUG para probar un evento público real");
    await page.goto(`/e/${slug}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Lo que viene" })).toBeVisible();
  });

  test("el modo TV muestra la pantalla de fiesta cuando existe un evento real", async ({ page }) => {
    const slug = process.env.E2E_EVENT_SLUG;
    test.skip(!slug, "Configura E2E_EVENT_SLUG para probar un evento público real");
    await page.goto(`/e/${slug}/tv`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Sonando ahora" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "A continuación" })).toBeVisible();
    await expect(page.getByRole("img", { name: "Código QR para pedir canciones" })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
  });
});
