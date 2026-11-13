import { expect, type Page, test } from "@playwright/test";
import es from "../messages/es.json" with { type: "json" };
import { seed } from "./seed";

// Recipe page v3 and its postcard (PRD-10), on the complete seeded recipe: light red cover, memory and audio.

const RGBA = /^rgba\((\d+), (\d+), (\d+), 0\.7\)$/;

const postcardWidth = async (page: Page) => (await page.locator(".postal").boundingBox())?.width;

const panel = (page: Page) => page.locator("header .receta-panel");

test.describe("a 1440 px", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/recetas/${seed.full.slug}`);
  });

  test("el panel del hero mide ~846 px y lleva el color rojizo que el servidor sacó de la portada", async ({
    page,
  }) => {
    const box = await panel(page).boundingBox();
    expect(box?.width).toBeGreaterThan(840);
    expect(box?.width).toBeLessThan(852);
    const color = await page
      .locator("article")
      .first()
      .evaluate((el) => getComputedStyle(el).getPropertyValue("--color-receta-panel").trim());
    const [, r, g, b] = (RGBA.exec(color) ?? []).map(Number);
    expect(color).toMatch(RGBA);
    expect(r).toBeGreaterThan(g! + 30); // reddish…
    expect(r).toBeGreaterThan(b! + 30);
    expect(r).toBeLessThan(seed.full.coverColor.r); // …and darkened for the papel text
    expect(await panel(page).evaluate((el) => getComputedStyle(el).backgroundImage)).toContain(color);
  });

  test("conserva el ▶ de Ingredientes, Preparación y Paso 1", async ({ page }) => {
    for (const title of [es["recipe.ingredients"], es["recipe.instructions"], "Paso 1"]) {
      await expect(page.getByRole("button", { name: `Escuchar ${title}` })).toBeVisible();
    }
  });

  test("la fila de relacionadas desplaza en horizontal y tiene hasta 5 tarjetas", async ({ page }) => {
    const band = page.getByRole("region", { name: es["recipe.related"] });
    const row = band.getByRole("list");
    const cards = row.getByRole("listitem");
    await expect(cards.first()).toBeVisible();
    expect(await cards.count()).toBeGreaterThanOrEqual(3);
    expect(await cards.count()).toBeLessThanOrEqual(5);
    expect(await row.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
    await row.evaluate((el) => el.scrollBy({ left: 500, behavior: "instant" }));
    await expect.poll(() => row.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  });

  test("la portada abre la postal; un clic la voltea a la memoria; Esc la cierra", async ({ page }) => {
    await page.getByRole("button", { name: `Ver la postal de ${seed.full.title}` }).click();
    const dialog = page.getByRole("dialog", { name: `Postal de ${seed.full.title}` });
    await expect(dialog.getByText(seed.full.title, { exact: true })).toBeVisible();
    await expect(dialog.getByText(seed.full.region, { exact: true })).toBeVisible();
    // Its full size (716 px tall fits in 90 % of 900), once the dialog's zoom-in ends.
    await expect.poll(() => postcardWidth(page)).toBeCloseTo(1128, 0);

    const memory = dialog.getByRole("region", { name: es["postcard.memory"] });
    await dialog.getByRole("button", { name: es["postcard.flip"], pressed: false }).click();
    await expect(dialog.getByRole("button", { name: es["postcard.flip"], pressed: true })).toBeFocused();
    await expect(memory).toContainText(seed.full.memory.slice(0, 40));
    await expect(memory).toBeInViewport();
    expect(await memory.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true); // long: it scrolls

    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  });
});

test("a 402 px la página no desborda en horizontal; la fila de relacionadas desplaza dentro de sí", async ({
  page,
}) => {
  await page.setViewportSize({ width: 402, height: 874 });
  await page.goto(`/recetas/${seed.full.slug}`);
  await expect(page.getByRole("heading", { level: 1, name: seed.full.title })).toBeVisible();
  const page_ = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }));
  expect(page_.scroll).toBeLessThanOrEqual(page_.client);
  const row = page.getByRole("region", { name: es["recipe.related"] }).getByRole("list");
  expect(await row.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);

  await page.getByRole("button", { name: `Ver la postal de ${seed.full.title}` }).click();
  await expect.poll(() => postcardWidth(page)).toBeCloseTo(402 - 32, 0); // the window less 1 rem a side
});
