import { expect, test } from "@playwright/test";
import es from "../messages/es.json" with { type: "json" };

// PRD-19: the about page, fixed text and photos; no data from the API.

for (const [width, height] of [
  [1440, 900],
  [402, 874],
]) {
  test(`a ${width} px /nosotrxs no desborda a lo ancho y el carrusel se desplaza en su caja`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/nosotrxs");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(es["nav.about"]);
    await expect(page).toHaveTitle(`${es["nav.about"]} · ${es["site.name"]}`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);

    const row = page.getByRole("region", { name: es["about.carousel"] }).getByRole("list");
    const { scrollWidth, clientWidth } = await row.evaluate((el) => ({
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
    }));
    expect(scrollWidth).toBeGreaterThan(clientWidth);
    await row.evaluate((el) => el.scrollBy({ left: el.clientWidth, behavior: "instant" }));
    await expect.poll(() => row.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  });
}

test("/nosotrxs comparte su foto principal", async ({ page }) => {
  await page.goto("/nosotrxs");
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /nosotrxs-main/);
  await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute("content", es["site.name"]);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/nosotrxs$/);
});

test("/nuestra-historia termina en /nosotrxs", async ({ page }) => {
  const res = await page.request.get("/nuestra-historia", { maxRedirects: 0 });
  expect(res.status()).toBe(308);
  await page.goto("/nuestra-historia");
  await expect(page).toHaveURL("/nosotrxs");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(es["nav.about"]);
});

test("a 1440 px el enlace de la barra lleva a /nosotrxs", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("banner").getByRole("link", { name: es["nav.about"], exact: true }).click();
  await expect(page).toHaveURL("/nosotrxs");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(es["nav.about"]);
});

test("a 402 px el enlace del menú lleva a /nosotrxs", async ({ page }) => {
  await page.setViewportSize({ width: 402, height: 874 });
  await page.goto("/");
  await page.getByRole("banner").getByRole("button", { name: es["nav.menu"] }).click();
  const menu = page.getByRole("dialog", { name: es["nav.menuTitle"] });
  await menu.getByRole("link", { name: es["nav.about"], exact: true }).click();
  await expect(page).toHaveURL("/nosotrxs");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(es["nav.about"]);
});

test("una foto del carrusel abre el visor, que recorre todas y devuelve el foco", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/nosotrxs");
  const carousel = page.getByRole("region", { name: es["about.carousel"] });
  const photo = carousel.getByRole("button", { name: es["about.carousel1Alt"] });
  await photo.click();
  const viewer = page.getByRole("dialog", { name: es["about.photos"] });
  await expect(viewer.getByRole("img", { name: es["about.carousel1Alt"] })).toBeVisible();
  await expect(viewer).toContainText("Foto 2 de 3");
  await page.keyboard.press("ArrowRight");
  await expect(viewer.getByRole("img", { name: es["about.carousel2Alt"] })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(viewer).toBeHidden();
  await expect(photo).toBeFocused();
});

test("a 1440 px los botones del carrusel lo mueven", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/nosotrxs");
  const carousel = page.getByRole("region", { name: es["about.carousel"] });
  const row = carousel.getByRole("list");
  await expect(carousel.getByRole("button", { name: es["about.previous"] })).toBeDisabled();
  await carousel.getByRole("button", { name: es["about.next"] }).click();
  await expect.poll(() => row.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  await expect(carousel.getByRole("button", { name: es["about.next"] })).toBeDisabled();
  await expect(carousel.getByRole("button", { name: es["about.previous"] })).toBeEnabled();
});
