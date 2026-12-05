import { expect, type Page, test } from "@playwright/test";
import es from "../messages/es.json" with { type: "json" };
import { adminPb } from "./seed";

const email = "admin@sobremesa.local";
const password = "sobremesa123";

async function signIn(page: Page) {
  await page.getByLabel(es["auth.email"]).fill(email);
  await page.getByLabel(es["auth.password"], { exact: true }).fill(password);
  await page.getByRole("button", { name: es["auth.submitSignIn"] }).click();
}

test.describe("cuenta", () => {
  // The bio flow edits the real admin account: keep its bio and put it back afterwards.
  let originalBio = "";
  test.beforeAll(async () => {
    const pb = await adminPb();
    originalBio = (await pb.collection("users").getFirstListItem(pb.filter("email = {:email}", { email })))
      .bio;
  });
  test.afterAll(async () => {
    const pb = await adminPb();
    const admin = await pb.collection("users").getFirstListItem(pb.filter("email = {:email}", { email }));
    await pb.collection("users").update(admin.id, { bio: originalBio });
  });

  test("entrar → Mi perfil → editar la bio → recargar → Cerrar sesión", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/entrar");
    await signIn(page);
    await expect(page).toHaveURL("/");

    const header = page.getByRole("banner");
    // On desktop too the account menu is a side sheet (recipe-show-v2.md), not a dropdown.
    await header.getByRole("button", { name: es["account.menu"] }).click();
    const menu = page.getByRole("dialog", { name: es["account.menu"] });
    await expect(menu.getByText(/^¡Hola/)).toBeVisible();
    await menu.getByRole("link", { name: es["account.profile"] }).click();
    await expect(page).toHaveURL("/cuenta/perfil");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(es["profile.title"]);
    // Published recipes and memories moved to /plataforma (PRD-07).
    await expect(page.getByLabel(es["profile.bio"])).toBeVisible();
    await expect(page.getByRole("heading", { name: /Mis (recetas|memorias) publicadas/ })).toHaveCount(0);

    const bio = `e2e bio ${Date.now()}`;
    await page.getByLabel(es["profile.bio"]).fill(bio);
    await page.getByRole("button", { name: es["form.save"] }).click();
    await expect(page.getByRole("status")).toHaveText(es["form.saved"]);

    await page.reload();
    await expect(page.getByLabel(es["profile.bio"])).toHaveValue(bio);

    await header.getByRole("button", { name: es["account.menu"] }).click();
    await page
      .getByRole("dialog", { name: es["account.menu"] })
      .getByRole("button", { name: es["account.signOut"] })
      .click();
    await expect(page).toHaveURL("/");
    await expect(header.getByRole("link", { name: es["nav.signIn"] })).toBeVisible();
    await expect(header.getByRole("button", { name: es["account.menu"] })).toHaveCount(0);
  });

  test("a 402 px el menú de cuenta se abre en un panel lateral", async ({ page }) => {
    await page.setViewportSize({ width: 402, height: 874 });
    await page.goto("/entrar");
    await signIn(page);
    await expect(page).toHaveURL("/");
    await page.getByRole("banner").getByRole("button", { name: es["account.menu"] }).click();
    const sheet = page.getByRole("dialog", { name: es["account.menu"] });
    await sheet.getByRole("link", { name: es["account.profile"] }).click();
    await expect(page).toHaveURL("/cuenta/perfil");
    await page.getByRole("link", { name: es["account.configureAccount"] }).click();
    await expect(page).toHaveURL("/cuenta/configuracion");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(es["settings.title"]);
    await expect(page.getByLabel(es["settings.emailVisibility"])).toBeVisible();
    await expect(page.getByText("Idioma")).toHaveCount(0); // accounts stay in Spanish
  });

  test("/cuenta/perfil sin sesión manda a entrar y, tras entrar, regresa", async ({ page }) => {
    await page.goto("/cuenta/perfil");
    await expect(page).toHaveURL("/entrar?next=%2Fcuenta%2Fperfil");
    await signIn(page);
    await expect(page).toHaveURL("/cuenta/perfil");
    await expect(page.getByLabel(es["profile.bio"])).toBeVisible();
  });

  for (const next of [
    "/%09/evil.example",
    "/%0A/evil.example",
    "/%5Cevil.example",
    "/.//evil.example",
    "/%2E//evil.example",
  ]) {
    test(`un next=${next} no saca del sitio al entrar`, async ({ page }) => {
      await page.goto(`/entrar?next=${next}`);
      await signIn(page);
      await expect(page).toHaveURL("/");
      expect(new URL(page.url()).origin).toBe("http://127.0.0.1:3001");
    });
  }

  test("un correo o contraseña equivocados se avisan sin salir de la página", async ({ page }) => {
    await page.goto("/entrar");
    await page.getByLabel(es["auth.email"]).fill(email);
    await page.getByLabel(es["auth.password"], { exact: true }).fill("equivocada");
    await page.getByRole("button", { name: es["auth.submitSignIn"] }).click();
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(es["auth.wrongCredentials"]);
    await expect(page).toHaveURL("/entrar");
  });

  const continueWithGoogle = es["auth.oauth"].replace("{provider}", "Google");

  test("con Google habilitado en PocketBase, entrar y registro ofrecen «Continuar con Google»", async ({
    page,
  }) => {
    await page.route("**/api/collections/users/auth-methods*", (route) =>
      route.fulfill({
        json: {
          password: { enabled: true, identityFields: ["email"] },
          oauth2: {
            enabled: true,
            providers: [
              { name: "google", displayName: "Google", state: "s", authURL: "https://accounts.google.com/" },
            ],
          },
        },
      }),
    );
    for (const width of [402, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const path of ["/entrar", "/registro"]) {
        await page.goto(path);
        const google = page.getByRole("main").getByRole("button", { name: continueWithGoogle });
        await expect(google).toBeVisible();
        await page.keyboard.press("Tab"); // keyboard modality, so focus() matches :focus-visible
        await google.focus();
        await expect(google).toHaveCSS("outline-style", "solid");
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      }
    }
  });

  test("cerrar la ventana de Google avisa y no deja abierta la conexión de tiempo real", async ({ page }) => {
    // Google is faked with a local page; the realtime subscription is the real one of the local PocketBase.
    await page.route("**/api/collections/users/auth-methods*", (route) =>
      route.fulfill({
        json: {
          oauth2: {
            enabled: true,
            providers: [
              { name: "google", displayName: "Google", state: "s", authURL: "/robots.txt?redirect=" },
            ],
          },
        },
      }),
    );
    let open = 0;
    let done = 0;
    const isStream = (r: { method(): string; url(): string }) =>
      r.method() === "GET" && new URL(r.url()).pathname === "/api/realtime";
    page.on("request", (r) => void (isStream(r) && open++));
    page.on("requestfinished", (r) => void (isStream(r) && done++));
    page.on("requestfailed", (r) => void (isStream(r) && done++));

    await page.goto("/registro");
    const popupOpened = page.waitForEvent("popup");
    await page.getByRole("button", { name: continueWithGoogle }).click();
    const popup = await popupOpened;
    await expect.poll(() => popup.url()).toContain("/robots.txt");
    expect(open).toBe(1);
    await popup.close();

    await expect(page.getByRole("main").getByRole("alert")).toHaveText(es["auth.oauthClosed"]);
    await expect(page.getByRole("button", { name: continueWithGoogle })).toBeEnabled();
    await expect.poll(() => done).toBe(open);
  });

  test("sin proveedores OAuth (PocketBase local), entrar y registro no muestran el botón de Google", async ({
    page,
  }) => {
    for (const path of ["/entrar", "/registro"]) {
      const methods = page.waitForResponse("**/api/collections/users/auth-methods*");
      await page.goto(path);
      await methods;
      await expect(page.getByLabel(es["auth.email"])).toBeVisible();
      await expect(page.getByRole("button", { name: continueWithGoogle })).toHaveCount(0);
    }
  });

  test("las páginas de cuenta, de la plataforma, entrar y registro no se indexan", async ({ page }) => {
    for (const path of [
      "/entrar",
      "/registro",
      "/cuenta/perfil",
      "/cuenta/configuracion",
      "/plataforma/recetas",
    ]) {
      await page.goto(path);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    }
  });

  for (const width of [402, 1440, 1920]) {
    test(`a ${width} px entrar, registro y las páginas de cuenta no desbordan`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const path of ["/entrar", "/registro"]) {
        await page.goto(path);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      }
      await page.goto("/entrar");
      await signIn(page);
      await expect(page).toHaveURL("/");
      for (const path of ["/cuenta/perfil", "/cuenta/configuracion"]) {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await expect(page.getByRole("button", { name: es["form.save"] })).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      }
    });
  }
});
