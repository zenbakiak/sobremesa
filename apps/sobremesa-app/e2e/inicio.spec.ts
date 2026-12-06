import { expect, test, type Page } from "@playwright/test";
import es from "../messages/es.json" with { type: "json" };
import { seed } from "./seed";

/** The home's recipes load in the browser, in random order (features/recetas/home-query.ts). */
const carousel = (page: Page) => page.getByRole("group", { name: es["home.recipesTitle"], exact: true });

/** Waits for the carousel and moves it with "next" until the recipe titled `title` is in front. The seed has fewer
 *  than ten published recipes, so every one is in the carousel. */
async function bringToFront(page: Page, title: string) {
  await expect(carousel(page)).toBeVisible();
  const titles = await page.locator(".coverflow-slide h3").allTextContents();
  const at = titles.indexOf(title);
  expect(at, `${title} in ${titles.join(", ")}`).toBeGreaterThanOrEqual(0);
  for (let i = 0; i < at; i++) await page.getByRole("button", { name: es["carousel.next"] }).click();
  await expect(page.locator('[data-pos="0"]')).toContainText(title);
}

test("la portada muestra el lema, la receta y la memoria publicadas, y no los borradores", async ({
  page,
}) => {
  const res = await page.goto("/");
  expect(res?.ok()).toBe(true);
  await expect(page).toHaveTitle(new RegExp(es["site.name"]));
  await expect(page.getByRole("heading", { level: 1, name: es["home.title"] })).toBeVisible();

  // The published recipe is in the carousel (in random order): brought in front, it shows.
  await bringToFront(page, seed.recipe.title);
  await expect(page.getByRole("heading", { level: 3, name: seed.recipe.title })).toBeVisible();
  await expect(page.getByRole("heading", { level: 3, name: seed.memory.title })).toBeVisible();
  await expect(page.getByText(seed.draft.title)).toHaveCount(0);
});

test("el enlace de una receta de la portada abre su detalle", async ({ page }) => {
  await page.goto("/");
  await bringToFront(page, seed.recipe.title);
  await page.getByRole("link", { name: seed.recipe.title }).click();
  await expect(page).toHaveURL(new RegExp(`/recetas/${seed.recipe.slug}$`));
});

test("los botones del carrusel cambian la receta del frente", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const front = page.locator('[data-pos="0"]');
  await bringToFront(page, seed.recipe.title);
  await page.getByRole("button", { name: es["carousel.next"] }).click();
  await expect(front).not.toContainText(seed.recipe.title);
});

test.describe("gestos del carrusel", () => {
  const front = (page: Page) => page.locator('[data-pos="0"] h3');
  const stage = (page: Page) => page.locator(".coverflow-stage");

  /** Scrolls the stage into view (it sits below the fold) and returns its centre. */
  const centre = async (page: Page) => {
    await stage(page).scrollIntoViewIfNeeded();
    const box = (await stage(page).boundingBox())!;
    return [box.x + box.width / 2, box.y + box.height / 2] as const;
  };

  /** Mouse drag of (`dx`, `dy`) px from the middle of the stage, over the card in front. */
  const drag = async (page: Page, dx: number, dy = 0) => {
    const [x, y] = await centre(page);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 5 });
    await page.mouse.move(x + dx, y + dy, { steps: 5 });
    await page.mouse.up();
  };

  test("a 1440 px, arrastrar con el mouse cambia la receta sin abrirla, y de vuelta", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    const first = await front(page).textContent();
    await drag(page, -150);
    await expect(front(page)).not.toHaveText(first!);
    await expect(page).toHaveURL(/\/$/);
    await drag(page, 150);
    await expect(front(page)).toHaveText(first!);
    // Dragging from a side card (inert) moves it too.
    const side = (await page.locator('[data-pos="1"]').boundingBox())!;
    await page.mouse.move(side.x + side.width / 2, side.y + side.height / 2);
    await page.mouse.down();
    await page.mouse.move(side.x + side.width / 2 - 150, side.y + side.height / 2, { steps: 5 });
    await page.mouse.up();
    await expect(front(page)).not.toHaveText(first!);
  });

  test("a 1440 px, un arrastre corto o vertical sobre la receta del frente no la cambia ni la abre", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    const first = await front(page).textContent();
    await drag(page, 25);
    await drag(page, 0, 150);
    await page.waitForTimeout(300); // a navigation, if the click went through, would have started by now
    await expect(page).toHaveURL(/\/$/);
    await expect(front(page)).toHaveText(first!);
  });

  test("a 402 px con pantalla táctil, deslizar el dedo cambia la receta y el desliz vertical desplaza la página", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 402, height: 874 },
      hasTouch: true,
      isMobile: true,
    });
    const page = await context.newPage();
    await page.goto("/");
    const first = await front(page).textContent();
    // Real touches (CDP), so the browser applies touch-action and cancels the pointer when it scrolls.
    const cdp = await context.newCDPSession(page);
    const swipe = async (dx: number, dy: number) => {
      const [x, y] = await centre(page);
      const at = (f: number) => [{ x: x + dx * f, y: y + dy * f }];
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0) });
      for (const f of [0.2, 0.4, 0.6, 0.8, 1])
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(f) });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    };

    await centre(page); // scroll the stage in first, so only the swipe can scroll the page below
    const scrollY = await page.evaluate(() => window.scrollY);
    await swipe(5, -200);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(scrollY);
    await expect(front(page)).toHaveText(first!);

    await swipe(-150, 0);
    await expect(front(page)).not.toHaveText(first!);
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 402);
    // A swipe leaves no click behind: the first Enter on the card in front opens it.
    await page.locator('[data-pos="0"] a').first().focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/recetas\/[^/]+$/);
    await context.close();
  });

  test("la rueda horizontal cambia exactamente una receta; la vertical desplaza la página", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await expect(carousel(page)).toBeVisible();
    const titles = await page.locator(".coverflow-slide h3").allTextContents();
    const first = await front(page).textContent();
    await page.mouse.move(...(await centre(page)));

    const scrollY = await page.evaluate(() => window.scrollY);
    await page.mouse.wheel(0, 300);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(scrollY);
    await expect(front(page)).toHaveText(first!);

    await page.mouse.move(...(await centre(page)));
    await page.mouse.wheel(200, 0);
    await expect(front(page)).toHaveText(titles[1]);
    await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 1440);
  });

  test("un clic simple en la receta del frente la abre", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await page.locator('[data-pos="0"] a').first().click();
    await expect(page).toHaveURL(/\/recetas\/[^/]+$/);
  });
});
