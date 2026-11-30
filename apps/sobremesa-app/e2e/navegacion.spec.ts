import { expect, test, type Locator, type Page, type Request } from "@playwright/test";
import es from "../messages/es.json" with { type: "json" };

// Navigating between recipes opens the one clicked, after the router prefetched several of them. With
// experimental.varyParams on (next.config.ts), each /_tree prefetch of /recetas/[slug] said its page depends on no
// param, so the router kept the last one prefetched for every slug: the carousel and "Recetas relacionadas" opened
// another recipe, always the same one. Next only prefetches in production, so this runs against `next start`:
// `pnpm build`, then `E2E_START=true pnpm e2e navegacion` (playwright.config.ts starts `pnpm start` instead).
test.skip(process.env.E2E_START !== "true", "el router solo precarga con next start (E2E_START=true)");

// The browser's own calls to PocketBase (live updates, visit counts) say nothing about navigation; without them, ten
// repetitions of this file stay under PocketBase's rate limit (300 requests in 10 s), which would leave a page
// without its related recipes.
test.beforeEach(async ({ page }) => {
  for (const url of ["**/api/realtime", "**/api/sobremesa/track", "**/api/sobremesa/stats"])
    await page.route(url, (route) => route.abort());
});

/** Lets the router prefetch two recipe pages (their route tree or their page segment) and no more, scrolls with
 *  `scroll` and waits until both prefetches are over: enough to keep the wrong one, since the page opened is the
 *  first. The rest are aborted so that every run is the same (the router prefetches two to four, depending on timing)
 *  and their renders don't count against PocketBase's rate limit. Over means finished or aborted: the router aborts
 *  the request once it has read it. */
async function twoRecipePrefetches(page: Page, scroll: () => Promise<void>) {
  const isRecipePrefetch = (req: Request) =>
    !!req.headers()["next-router-segment-prefetch"] && new URL(req.url()).pathname.startsWith("/recetas/");
  const allowed = new Set<string>();
  await page.route("**/recetas/**", (route) => {
    const req = route.request();
    if (!isRecipePrefetch(req)) return route.fallback();
    const path = new URL(req.url()).pathname;
    if (allowed.size < 2) allowed.add(path);
    return allowed.has(path) ? route.fallback() : route.abort();
  });
  const done = new Set<string>();
  const settle = (req: Request) => {
    const path = new URL(req.url()).pathname;
    if (isRecipePrefetch(req) && allowed.has(path)) done.add(path);
  };
  page.on("requestfinished", settle);
  page.on("requestfailed", settle);
  await scroll();
  await expect.poll(() => done.size).toBe(2);
  page.off("requestfinished", settle);
  page.off("requestfailed", settle);
}

/** Clicks the recipe link `link` and checks the page that opens is that recipe. */
async function open(page: Page, link: Locator, title: string) {
  const href = (await link.getAttribute("href"))!;
  await link.click();
  await expect(page).toHaveURL(new RegExp(`${href}$`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
}

/** The home with the carousel in view, once the router prefetched two of its recipes. */
async function homeWithPrefetches(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const carousel = page.getByRole("group", { name: es["home.recipesTitle"] });
  await twoRecipePrefetches(page, () => carousel.scrollIntoViewIfNeeded());
  return carousel;
}

const frontCard = (carousel: Locator) => carousel.locator('[data-pos="0"] a').first();

test("cada tarjeta del carrusel abre su receta, también después de volver a la portada", async ({ page }) => {
  const carousel = await homeWithPrefetches(page);
  for (let round = 0; round < 2; round++) {
    await open(page, frontCard(carousel), (await frontCard(carousel).getAttribute("aria-label"))!);
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await carousel.getByRole("button", { name: es["carousel.next"] }).click();
  }
});

test("después de la portada, cada receta relacionada abre esa receta", async ({ page }) => {
  const carousel = await homeWithPrefetches(page);
  const href = (await frontCard(carousel).getAttribute("href"))!;
  await frontCard(carousel).click();
  await expect(page).toHaveURL(new RegExp(`${href}$`));

  const related = page.getByRole("region", { name: es["recipe.related"] });
  for (let hop = 0; hop < 2; hop++) {
    const card = related.getByRole("link").nth(hop);
    await open(page, card, (await card.getByRole("heading", { level: 3 }).textContent())!);
  }
});
