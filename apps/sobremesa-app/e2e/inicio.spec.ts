import { expect, test } from "@playwright/test";
import es from "../messages/es.json" with { type: "json" };
import { seed } from "./seed";

test("la portada muestra el lema, la receta y la memoria publicadas, y no los borradores", async ({
  page,
}) => {
  const res = await page.goto("/");
  expect(res?.ok()).toBe(true);
  await expect(page).toHaveTitle(new RegExp(es["site.name"]));
  await expect(page.getByRole("heading", { level: 1, name: es["home.title"] })).toBeVisible();

  // The newest published recipe is the card in front of the carousel.
  await expect(page.getByRole("heading", { level: 3, name: seed.recipe.title })).toBeVisible();
  await expect(page.getByRole("heading", { level: 3, name: seed.memory.title })).toBeVisible();
  await expect(page.getByText(seed.draft.title)).toHaveCount(0);
});

test("el enlace de una receta de la portada abre su detalle", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: seed.recipe.title }).click();
  await expect(page).toHaveURL(new RegExp(`/recetas/${seed.recipe.slug}$`));
});

test("los botones del carrusel cambian la receta del frente", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const front = page.locator('[data-pos="0"]');
  await expect(front).toContainText(seed.recipe.title);
  await page.getByRole("button", { name: es["carousel.next"] }).click();
  await expect(front).not.toContainText(seed.recipe.title);
});
