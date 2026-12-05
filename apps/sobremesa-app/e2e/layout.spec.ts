import { expect, test } from "@playwright/test";
import es from "../messages/es.json" with { type: "json" };

test("a 1440 px la cabecera muestra Nuestras recetas, Memorias y Nosotrxs, sin menú", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: es["nav.ourRecipes"] })).toHaveAttribute("href", "/recetas");
  await expect(header.getByRole("link", { name: es["nav.ourRecipes"] })).toBeVisible();
  await expect(header.getByRole("link", { name: es["nav.memories"] })).toBeVisible();
  await expect(header.getByRole("link", { name: es["nav.about"] })).toBeVisible();
  await expect(header.getByRole("link", { name: es["nav.write"] })).toBeVisible();
  await expect(header.getByRole("button", { name: es["nav.menu"] })).toBeHidden();
  await expect(page.getByRole("contentinfo").getByRole("link", { name: es["nav.faq"] })).toBeVisible();
});

test("a 402 px la navegación vive en el menú", async ({ page }) => {
  await page.setViewportSize({ width: 402, height: 874 });
  await page.goto("/");
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: es["nav.ourRecipes"] })).toBeHidden();
  await expect(header.getByRole("link", { name: es["nav.memories"] })).toBeHidden();
  await expect(header.getByRole("link", { name: es["nav.about"] })).toBeHidden();
  await expect(header.getByRole("link", { name: es["nav.search"] })).toBeVisible();
  await expect(page.getByRole("contentinfo").getByRole("link", { name: es["nav.faq"] })).toBeVisible();

  await header.getByRole("button", { name: es["nav.menu"] }).click();
  const menu = page.getByRole("dialog", { name: es["nav.menuTitle"] });
  await expect(menu.getByRole("link", { name: es["nav.contact"] })).toBeVisible();
  await expect(menu.getByRole("link", { name: es["nav.ourRecipes"] })).toHaveAttribute("href", "/recetas");
});

test("a 768 px, donde los enlaces no caben junto al logo, siguen en el menú y la cabecera no se corta", async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("/");
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: es["nav.ourRecipes"] })).toBeHidden();
  await expect(header.getByRole("link", { name: es["nav.write"] })).toBeVisible();
  const menuButton = header.getByRole("button", { name: es["nav.menu"] });
  await expect(menuButton).toBeVisible();
  expect((await menuButton.boundingBox())!.x + 32).toBeLessThanOrEqual(768);
});

test("el enlace para saltar al contenido lleva a main", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: es["layout.skip"] });
  await expect(skip).toBeFocused();
  await skip.press("Enter");
  await expect(page.locator("main")).toBeFocused();
});

test("a 1920 px el contenido se centra en 1440 px y los fondos llegan al borde", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1000 });
  await page.goto("/recetas");
  const box = async (locator: ReturnType<typeof page.locator>) => {
    const b = await locator.boundingBox();
    if (!b) throw new Error("sin caja");
    return { left: Math.round(b.x), right: Math.round(b.x + b.width) };
  };
  const header = page.getByRole("banner");
  expect(await box(header)).toEqual({ left: 0, right: 1920 });
  expect(await box(page.locator("footer > img"))).toEqual({ left: 0, right: 1920 });
  // The 1440 px band starts at 240: the header logo and the pills keep its 60 px padding (`contenedor`).
  expect((await box(header.getByRole("link", { name: es["site.name"] }))).left).toBe(300);
  expect(await box(page.locator("main header"))).toEqual({ left: 0, right: 1920 });
  expect(await box(page.getByRole("navigation", { name: es["recipes.termsNav"] }))).toEqual({
    left: 300,
    right: 1620,
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1920);
});
