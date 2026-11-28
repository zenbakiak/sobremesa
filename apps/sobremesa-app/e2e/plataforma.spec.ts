import { expect, type Page, test } from "@playwright/test";
import es from "../messages/es.json" with { type: "json" };
import { seed } from "./seed";

// The seeded recipes belong to the first user, the admin account of `make setup` (global-setup.ts).
async function signIn(page: Page) {
  await page.getByLabel(es["auth.email"]).fill("admin@sobremesa.local");
  await page.getByLabel(es["auth.password"], { exact: true }).fill("sobremesa123");
  await page.getByRole("button", { name: es["auth.submitSignIn"] }).click();
}

test.describe("plataforma", () => {
  test("/plataforma/recetas sin sesión manda a entrar y, tras entrar, regresa", async ({ page }) => {
    await page.goto("/plataforma/recetas");
    await expect(page).toHaveURL("/entrar?next=%2Fplataforma%2Frecetas");
    await signIn(page);
    await expect(page).toHaveURL("/plataforma/recetas");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(es["myRecipes.title"]);
  });

  test("el ícono «Escribir receta» lleva a entrar y, tras entrar, a una receta nueva", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await page.getByRole("banner").getByRole("link", { name: es["nav.write"] }).click();
    await expect(page).toHaveURL("/entrar?next=%2Fplataforma%2Frecetas%2Fnew");
    await signIn(page);
    await expect(page).toHaveURL("/plataforma/recetas/new");
  });

  test("Mis recetas busca y filtra por estado desde la URL", async ({ page }) => {
    await page.goto("/entrar?next=%2Fplataforma%2Frecetas");
    await signIn(page);
    await expect(page).toHaveURL("/plataforma/recetas");

    await page.getByLabel(es["myRecipes.search"]).fill("e2e Receta en");
    await expect(page).toHaveURL("/plataforma/recetas?q=e2e+Receta+en");
    const draft = page.getByRole("heading", { name: seed.draft.title });
    const review = page.getByRole("heading", { name: seed.review.title });
    await expect(draft).toBeVisible();
    await expect(review).toBeVisible();

    await page
      .getByRole("navigation", { name: es["myRecipes.status"] })
      .getByRole("link", { name: es["recipeStatus.draft"] })
      .click();
    await expect(page).toHaveURL("/plataforma/recetas?q=e2e+Receta+en&estado=borrador");
    await expect(review).toHaveCount(0);
    await expect(draft).toBeVisible();
    const actions = page.getByRole("group", {
      name: es["myRecipes.actions"].replace("{title}", seed.draft.title),
    });
    await expect(actions.getByRole("link", { name: es["myRecipes.edit"] })).toBeVisible();
    await expect(actions.getByRole("button", { name: es["myRecipes.archive"] })).toBeVisible();

    await page.reload();
    await expect(page.getByLabel(es["myRecipes.search"])).toHaveValue("e2e Receta en");
    await expect(draft).toBeVisible();
    await expect(review).toHaveCount(0);
  });

  test("el menú de cuenta lleva a Mis recetas y, para un admin, ofrece Moderación", async ({ page }) => {
    await page.goto("/entrar");
    await signIn(page);
    await expect(page).toHaveURL("/");
    await page.getByRole("banner").getByRole("button", { name: es["account.menu"] }).click();
    const menu = page.getByRole("dialog", { name: es["account.menu"] });
    await expect(menu.getByRole("link", { name: es["account.memories"] })).toBeVisible();
    await expect(menu.getByRole("link", { name: es["account.moderation"] })).toBeVisible();
    await menu.getByRole("link", { name: es["account.recipes"] }).click();
    await expect(page).toHaveURL("/plataforma/recetas");
  });

  for (const width of [402, 1440]) {
    test(`a ${width} px Mis recetas no desborda`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/entrar?next=%2Fplataforma%2Frecetas");
      await signIn(page);
      await expect(page.getByRole("heading", { name: seed.draft.title })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    });
  }
});
