import { expect, type Locator, type Page, test } from "@playwright/test";
import es from "../messages/es.json" with { type: "json" };
import { seed } from "./seed";

// Recipe page v3 and its postcard (PRD-10), on the complete seeded recipe: light red cover, memory and audio.

const RGBA = /^rgba\((\d+), (\d+), (\d+), 0\.7\)$/;

const postcardWidth = async (page: Page) => (await page.locator(".postal").boundingBox())?.width;

const panel = (page: Page) => page.locator("header .receta-panel");

/** The background once its transition ends (reading the style first starts any pending one): the tint of a section
 *  whose ▶ reads (PRD-08) fades in. */
const settledBackground = (section: Locator) =>
  section.evaluate(async (el) => {
    getComputedStyle(el).getPropertyValue("background-color");
    await Promise.all(el.getAnimations().map((a) => a.finished));
    return getComputedStyle(el).backgroundColor;
  });

const nutrition = (page: Page) => page.getByRole("region", { name: es["nutrition.title"] });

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

  test("la tabla nutrimental está abierta, sin botón, en la columna de ingredientes", async ({ page }) => {
    const facts = nutrition(page);
    await expect(facts.getByRole("table")).toBeVisible();
    await expect(facts.getByText(es["nutrition.disclaimer"])).toBeVisible();
    await expect(facts.getByRole("button")).toBeHidden();
    const table = (await facts.boundingBox())!;
    const ingredients = (await page.getByRole("region", { name: es["recipe.ingredients"] }).boundingBox())!;
    const steps = (await page.getByRole("region", { name: es["recipe.instructions"] }).boundingBox())!;
    expect(table.y).toBeGreaterThan(ingredients.y + ingredients.height - 1); // under the ingredients…
    expect(table.x + table.width).toBeLessThan(steps.x); // …left of Preparación, inside its column
  });

  test("el corazón y Guardar van en la fila de Preparación, a la derecha, y no la tiñen", async ({
    page,
  }) => {
    const title = (await page
      .getByRole("heading", { level: 2, name: es["recipe.instructions"] })
      .boundingBox())!;
    const play = page.getByRole("button", { name: `Escuchar ${es["recipe.instructions"]}` });
    const heartButton = page.getByRole("button", { name: es["stats.like"] });
    const heart = (await heartButton.boundingBox())!;
    const steps = page.getByRole("region", { name: es["recipe.instructions"] });
    const section = (await steps.boundingBox())!;
    expect(Math.abs(heart.y + heart.height / 2 - (title.y + title.height / 2))).toBeLessThan(12);
    expect(heart.x).toBeGreaterThan((await play.boundingBox())!.x);
    const save = (await page.getByRole("button", { name: es["album.save"] }).boundingBox())!;
    expect(Math.abs(save.y - heart.y)).toBeLessThan(2);
    expect(save.x).toBeGreaterThan(heart.x); // Guardar after the heart (PRD-11 §9)…
    expect(section.x + section.width - (save.x + save.width)).toBeLessThan(16); // …at the right end
    const untinted = await settledBackground(page.getByRole("region", { name: es["recipe.ingredients"] }));
    await expect(async () => {
      // Clicks before hydration are lost: retry until React has the button.
      if ((await heartButton.getAttribute("aria-pressed")) === "false") await heartButton.click();
      await expect(heartButton).toHaveAttribute("aria-pressed", "true", { timeout: 500 });
    }).toPass();
    expect(await settledBackground(steps)).toBe(untinted);
    await heartButton.click(); // leave it as it was for the other specs
    await expect(heartButton).toHaveAttribute("aria-pressed", "false");
  });

  test("el ▶ de Preparación sigue tiñendo su sección mientras lee", async ({ page }) => {
    // The <audio> never ends (as in voz.spec.ts), so the ▶ stays on "Detener".
    await page.addInitScript(() => {
      HTMLMediaElement.prototype.play = () => Promise.resolve();
      HTMLMediaElement.prototype.pause = () => undefined;
    });
    await page.reload();
    const steps = page.getByRole("region", { name: es["recipe.instructions"] });
    const untinted = await settledBackground(page.getByRole("region", { name: es["recipe.ingredients"] }));
    expect(await settledBackground(steps)).toBe(untinted);
    const play = steps.getByRole("button", { name: `Escuchar ${es["recipe.instructions"]}` });
    await expect(async () => {
      if (await play.isVisible()) await play.click();
      await expect(steps.getByRole("button", { name: es["voz.stop"] })).toBeVisible({ timeout: 500 });
    }).toPass();
    expect(await settledBackground(steps)).not.toBe(untinted);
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

test("a 402 px la tabla nutrimental va entre ingredientes y Preparación, cerrada; su título la abre", async ({
  page,
}) => {
  await page.setViewportSize({ width: 402, height: 874 });
  await page.goto(`/recetas/${seed.full.slug}`);
  const facts = nutrition(page);
  const toggle = facts.getByRole("button", { name: es["nutrition.title"] });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(facts.getByRole("table")).toBeHidden();
  const box = (await facts.boundingBox())!;
  const ingredients = (await page.getByRole("region", { name: es["recipe.ingredients"] }).boundingBox())!;
  const steps = (await page.getByRole("region", { name: es["recipe.instructions"] }).boundingBox())!;
  expect(box.y).toBeGreaterThan(ingredients.y + ingredients.height - 1);
  expect(box.y + box.height).toBeLessThan(steps.y);

  // The title is the trigger: a click on its text (where the button's stretched area lies) opens it.
  const heading = facts.getByRole("heading", { name: es["nutrition.title"] });
  await heading.scrollIntoViewIfNeeded();
  const title = (await heading.boundingBox())!;
  await expect(async () => {
    // Clicks before hydration are lost: retry until React has the button.
    if ((await toggle.getAttribute("aria-expanded")) === "false")
      await page.mouse.click(title.x + title.width / 2, title.y + title.height / 2);
    await expect(toggle).toHaveAttribute("aria-expanded", "true", { timeout: 500 });
  }).toPass();
  await expect(facts.getByRole("table")).toBeVisible();
  await expect(facts.getByText(es["nutrition.disclaimer"])).toBeVisible();
  const page_ = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(page_).toBeLessThanOrEqual(0); // the open table fits the column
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

test("a 360 px, con la postal volteada, el timbre girado no se encima en «Tarjeta Postal»", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto(`/recetas/${seed.full.slug}`);
  await page.getByRole("button", { name: `Ver la postal de ${seed.full.title}` }).click();
  const dialog = page.getByRole("dialog", { name: `Postal de ${seed.full.title}` });
  await dialog.getByRole("button", { name: es["postcard.flip"], pressed: false }).click();
  await expect(dialog.getByRole("button", { name: es["postcard.flip"], pressed: true })).toBeFocused();
  // Once the card has turned (the boxes move while it does). The stamp's box includes its rotation.
  await page
    .locator(".postal-giro")
    .evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)));
  const stamp = (await page.locator(".postal-timbre").boundingBox())!;
  const heading = (await dialog.getByText(es["postcard.heading"], { exact: true }).boundingBox())!;
  expect(heading.x).toBeGreaterThan(stamp.x + stamp.width);
});
