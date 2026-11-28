import { expect, test } from "@playwright/test";
import es from "../messages/es.json" with { type: "json" };
import { seed } from "./seed";

// Recipe titles are h3 in the cards; the list has more than one page when the instance has many recipes, so the
// filtered list (a term only the seeded recipe is sure to have) is where absence is checked.
const card = (page: import("@playwright/test").Page, title: string) =>
  page.getByRole("heading", { level: 3, name: title });

test("/recetas lista las recetas publicadas y no los borradores ni las que están en revisión", async ({
  page,
}) => {
  const res = await page.goto("/recetas");
  expect(res?.ok()).toBe(true);
  await expect(page.getByRole("heading", { level: 1, name: es["recipes.title"] })).toBeVisible();
  await expect(card(page, seed.recipe.title)).toBeVisible();
  await expect(page.getByText(seed.draft.title)).toHaveCount(0);
  await expect(page.getByText(seed.review.title)).toHaveCount(0);
});

test("filtrar por un término reduce la lista y queda en la URL", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/recetas");
  const filters = page.getByRole("form", { name: es["recipes.filters"] });
  await filters.locator("summary", { hasText: /^Región$/ }).click();
  await filters.getByRole("checkbox", { name: seed.full.termName, exact: true }).check();
  await filters.getByRole("button", { name: es["recipes.apply"] }).click();

  await expect(page).toHaveURL(/[?&]terms=region(:|%3A)nuevo_leon/);
  await expect(card(page, seed.full.title)).toBeVisible();
  await expect(card(page, seed.recipe.title)).toHaveCount(0);
  await expect(page.getByRole("list", { name: es["recipes.active"] })).toContainText(seed.full.termName);

  // Both seeded terms at once (AND) still find the recipe.
  await page.goto(`/recetas?terms=${seed.full.terms.join(",")}`);
  await expect(card(page, seed.full.title)).toBeVisible();
});

test("el detalle de una receta muestra ingredientes, preparación y el enlace a sus recuerdos", async ({
  page,
}) => {
  const res = await page.goto(`/recetas/${seed.full.slug}`);
  expect(res?.ok()).toBe(true);
  await expect(page.getByRole("heading", { level: 1, name: seed.full.title })).toBeVisible();

  const ingredients = page.getByRole("region", { name: es["recipe.ingredients"] });
  await expect(ingredients.getByText(seed.full.ingredient)).toBeVisible();
  const steps = page.getByRole("region", { name: es["recipe.instructions"] });
  await expect(steps.getByRole("heading", { level: 3 }).first()).toHaveText("Paso 1");
  await expect(steps.getByRole("listitem").first()).toContainText(seed.full.step);

  await expect(page.getByRole("table")).toHaveCount(0);
  const nutrition = page.getByRole("dialog", { name: es["nutrition.title"] });
  await expect(async () => {
    // Clicks before hydration are lost: retry until React has the trigger.
    if (!(await nutrition.isVisible()))
      await page.getByRole("button", { name: es["nutrition.open"] }).click();
    await expect(nutrition).toBeVisible({ timeout: 500 });
  }).toPass();
  await expect(nutrition.getByRole("table")).toBeVisible();
  await expect(nutrition).toContainText(seed.full.unknownIngredient);
  await page.keyboard.press("Escape");

  // The memories live in the recipe's album since PRD-18; the page links it.
  await expect(card(page, seed.fullMemory.title)).toHaveCount(0);
  await expect(page.getByRole("link", { name: es["addMemory.album"] })).toBeVisible();
  const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? "{}");
  expect(ld).toMatchObject({ "@type": "Recipe", name: seed.full.title });
});

test("un ingrediente marcado sigue marcado al recargar", async ({ page }) => {
  await page.goto(`/recetas/${seed.full.slug}`);
  const box = page.getByRole("checkbox", { name: seed.full.ingredient });
  await expect(box).not.toBeChecked();
  await box.check();
  await page.reload();
  await expect(box).toBeChecked();
  await box.uncheck();
});

test("un término de la receta lleva a la lista filtrada", async ({ page }) => {
  await page.goto(`/recetas/${seed.full.slug}`);
  await page.getByRole("list", { name: es["recipe.terms"] }).getByRole("link").first().click();
  await expect(page).toHaveURL(/\/recetas\?terms=/);
  await expect(card(page, seed.full.title)).toBeVisible();
});

for (const r of [seed.draft, seed.review]) {
  test(`una receta que no está publicada da 404 a un anónimo (${r.slug})`, async ({ page }) => {
    const res = await page.goto(`/recetas/${r.slug}`);
    expect(res?.status()).toBe(404);
    await expect(page.getByText(r.title)).toHaveCount(0);
  });
}

test("el corazón cambia de estado", async ({ page }) => {
  await page.goto(`/recetas/${seed.full.slug}`);
  const heart = page.getByRole("button", { name: es["stats.like"] });
  await expect(heart).toHaveAttribute("aria-pressed", "false");
  await heart.click();
  await expect(heart).toHaveAttribute("aria-pressed", "true");
  await expect(heart).toHaveAccessibleDescription(es["stats.hearts.one"].replace("{n}", "1"));
  await expect(page.locator("span[data-slot=badge]")).toHaveText("1"); // the header's tags are links

  // The server kept it: after a reload the same visitor still has the heart.
  await page.reload();
  await expect(heart).toHaveAttribute("aria-pressed", "true");
  await heart.click();
  await expect(heart).toHaveAttribute("aria-pressed", "false");
});
