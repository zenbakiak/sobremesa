import { expect, type Page, test } from "@playwright/test";
import es from "../messages/es.json" with { type: "json" };
import { extractText } from "unpdf";
import { seed } from "./seed";

// The recipe on paper: the Imprimir button beside the heart and Guardar, and the print styles (app/globals.css) that
// leave only the recipe, black on white, on the complete seeded recipe (cover, gallery, memory, related ones).

const printButton = (page: Page) => page.getByRole("button", { name: es["recipe.print"] });

for (const width of [1440, 402]) {
  test(`a ${width} px, Imprimir va junto al corazón y Guardar, del mismo tamaño`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/recetas/${seed.full.slug}`);
    const heart = (await page.getByRole("button", { name: es["stats.like"] }).boundingBox())!;
    const save = (await page.getByRole("button", { name: es["album.save"] }).boundingBox())!;
    const print = (await printButton(page).boundingBox())!;
    expect(Math.abs(print.y - save.y)).toBeLessThan(2);
    expect(print.x).toBeGreaterThan(save.x + save.width);
    expect(print.x - (save.x + save.width)).toBeCloseTo(save.x - (heart.x + heart.width), 0);
    expect([print.width, print.height]).toEqual([save.width, save.height]);
    expect(print.x + print.width).toBeLessThanOrEqual(width);
  });
}

test("Imprimir abre el diálogo de impresión del navegador", async ({ page }) => {
  await page.goto(`/recetas/${seed.full.slug}`);
  await page.evaluate(() => {
    window.print = () => document.body.setAttribute("data-impreso", "");
  });
  // Clicks before hydration are lost: retry until React has the button.
  await expect(async () => {
    await printButton(page).click();
    await expect(page.locator("body[data-impreso]")).toHaveCount(1, { timeout: 500 });
  }).toPass();
});

test("al imprimir queda solo la receta: sin fotos, navegación, botones, recuerdos ni relacionadas", async ({
  page,
}) => {
  await page.goto(`/recetas/${seed.full.slug}`);
  await page.emulateMedia({ media: "print" });
  const article = page.locator("article");

  await expect(page.getByRole("heading", { level: 1, name: seed.full.title })).toBeVisible();
  await expect(article.getByText(seed.full.ingredient)).toBeVisible();
  await expect(article.getByText(seed.full.step)).toBeVisible();
  await expect(article.getByText(seed.full.lastStep)).toBeVisible();
  await expect(page.getByRole("region", { name: es["nutrition.title"] }).getByRole("table")).toBeVisible();

  await expect(page.getByRole("navigation", { name: es["nav.label"] })).toBeHidden();
  await expect(page.getByRole("contentinfo")).toBeHidden();
  await expect(page.getByRole("button", { name: `Ver la postal de ${seed.full.title}` })).toBeHidden();
  await expect(page.getByRole("region", { name: es["recipe.gallery"] })).toBeHidden();
  await expect(page.getByRole("region", { name: es["addMemory.question"] })).toBeHidden();
  await expect(page.getByRole("region", { name: es["recipe.related"] })).toBeHidden();
  for (const el of await page.locator("img, svg, button, input").all()) await expect(el).toBeHidden();

  // Black on white: no panel color, background or shadow is left.
  const colors = await article.evaluate((root) =>
    [root, ...root.querySelectorAll("*")].flatMap((el) => {
      const s = getComputedStyle(el);
      if (s.display === "none") return [];
      return [s.color, s.backgroundColor, s.backgroundImage, s.boxShadow];
    }),
  );
  expect(new Set(colors)).toEqual(new Set(["rgb(0, 0, 0)", "rgba(0, 0, 0, 0)", "none"]));

  await page.emulateMedia({ media: "screen" });
  await expect(printButton(page)).toBeVisible();
});

test("una receta de varias páginas no pierde ingredientes al cambiar de hoja", async ({ page }, info) => {
  const { long } = seed;
  await page.goto(`/recetas/${long.slug}`);
  const pdf = await page.pdf({ path: info.outputPath("receta.pdf"), format: "Letter" });
  const { text: pages } = await extractText(new Uint8Array(pdf), { mergePages: false });
  const text = pages.join("\n");
  const has = (page: string, mark: string) => new RegExp(`${mark}\\b`).test(page);
  const marks = long.groups.map((_, g) => Array.from({ length: long.perGroup }, (_, i) => `ING${g}-${i}`));
  expect(marks.flat().filter((m) => !has(text, m))).toEqual([]);
  // The case that lost lines: a group whose list starts on one page and ends on the next.
  const pageOf = (mark: string) => pages.findIndex((p) => has(p, mark));
  expect(marks.some((group) => pageOf(group[0]!) < pageOf(group.at(-1)!))).toBe(true);
});

test("las fotos escritas en Markdown en la historia y los pasos no se imprimen", async ({ page }) => {
  await page.goto(`/recetas/${seed.long.slug}`);
  const photos = page.getByRole("img", { name: seed.long.photoAlt });
  await expect(photos).toHaveCount(2);
  await expect(photos.first()).toBeVisible();
  await page.emulateMedia({ media: "print" });
  for (const photo of await photos.all()) await expect(photo).toBeHidden();
});
