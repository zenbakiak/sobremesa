import { expect, test, type Page } from "@playwright/test";
import es from "../messages/es.json" with { type: "json" };
import { seed } from "./seed";

const PB_URL = process.env.NEXT_PUBLIC_PB_URL ?? "http://127.0.0.1:8090";

// Recipe titles are h3 in the result cards.
const card = (page: Page, title: string) => page.getByRole("heading", { level: 3, name: title });

async function openPanel(page: Page) {
  await page.getByRole("link", { name: es["nav.search"] }).click();
  const input = page.getByRole("combobox", { name: es["nav.search"] });
  await expect(input).toBeFocused();
  return input;
}

test("la lupa sugiere la receta sembrada al escribir parte del título y la abre", async ({ page }) => {
  await page.goto("/");
  const input = await openPanel(page);
  await input.fill("Receta compl");
  const suggestion = page.getByRole("option", { name: new RegExp(seed.full.title) });
  await expect(suggestion).toBeVisible();
  await suggestion.click();
  await expect(page).toHaveURL(`/recetas/${seed.full.slug}`);
  await expect(page.getByRole("heading", { level: 1, name: seed.full.title })).toBeVisible();
});

test("Enter busca el texto en /buscar y la búsqueda queda entre las recientes", async ({ page }) => {
  await page.goto("/");
  const input = await openPanel(page);
  await input.fill(seed.full.title);
  await input.press("Enter");
  await expect(page).toHaveURL(/\/buscar\?q=e2e\+Receta\+completa$/);
  await expect(card(page, seed.full.title)).toBeVisible();
  await expect(
    page.getByRole("heading", {
      level: 2,
      name: `Mostrando resultados relacionados con: “${seed.full.title}”`,
    }),
  ).toBeVisible();

  await openPanel(page);
  await expect(
    page.getByRole("option", { name: `${es["search.recentLabel"]} ${seed.full.title}` }),
  ).toBeVisible();
});

test("un término filtra la búsqueda y conserva el texto; un enlace viejo con varios usa el primero", async ({
  page,
  request,
}) => {
  const titles = async (terms: string[]) => {
    const res = await request.get(`${PB_URL}/api/sobremesa/search?q=e2e&terms=${terms.join(",")}`);
    return ((await res.json()) as { items: { title: string }[] }).items.map((r) => r.title).sort();
  };
  const [nuevoLeon, coahuila] = [seed.full.terms[0], seed.otherRegion.terms[0]];
  const season = seed.full.terms[1];

  // From the panel of "Otros": the text stays and the other region's recipe is gone.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/buscar?q=e2e");
  await expect(card(page, seed.otherRegion.title)).toBeVisible();
  const nav = page.getByRole("navigation", { name: es["recipes.termsNav"] });
  const other = nav.getByRole("button", { name: es["recipes.other"] });
  await expect(async () => {
    // Clicks before hydration are lost: retry until React has the button.
    if ((await other.getAttribute("aria-expanded")) !== "true") await other.click();
    await expect(other).toHaveAttribute("aria-expanded", "true", { timeout: 500 });
  }).toPass();
  await nav
    .getByRole("group", { name: es["recipes.allTerms"] })
    .getByRole("link", { name: seed.full.termName, exact: true })
    .click();
  await expect(page).toHaveURL(/q=e2e&terms=region(:|%3A)nuevo_leon$/);
  expect(await titles([nuevoLeon])).toContain(seed.full.title);
  await expect(card(page, seed.full.title)).toBeVisible();
  await expect(card(page, seed.otherRegion.title)).toHaveCount(0);

  // An old link with two terms filters by the first one only.
  await page.goto(`/buscar?q=e2e&terms=${coahuila},${season}`);
  await expect(card(page, seed.otherRegion.title)).toBeVisible();
  await expect(card(page, seed.full.title)).toHaveCount(0);

  // A term without recipes offers the search without it.
  await page.goto("/buscar?q=e2e&terms=season:ano_nuevo_mx");
  expect(await titles(["season:ano_nuevo_mx"])).toEqual([]);
  await expect(page.getByText(es["recipes.emptyTerm"])).toBeVisible();
  await expect(page.getByRole("link", { name: es["recipes.showAll"] })).toHaveAttribute(
    "href",
    "/buscar?q=e2e",
  );
});

test("un borrador nunca aparece en las sugerencias ni en los resultados", async ({ page }) => {
  await page.goto("/");
  const input = await openPanel(page);
  await input.fill("e2e Receta");
  await expect(page.getByRole("option", { name: new RegExp(seed.recipe.title) })).toBeVisible();
  await expect(page.getByRole("option", { name: new RegExp(seed.draft.title) })).toHaveCount(0);
  await expect(page.getByRole("option", { name: new RegExp(seed.review.title) })).toHaveCount(0);

  await page.goto(`/buscar?q=${encodeURIComponent(seed.draft.title)}`);
  await expect(
    page
      .getByRole("heading", { level: 2, name: /Mostrando resultados relacionados con/ })
      .or(page.getByRole("heading", { level: 2, name: /No se encontraron resultados/ })),
  ).toBeVisible();
  // The text itself shows in the heading: the recipe would be a card.
  await expect(card(page, seed.draft.title)).toHaveCount(0);
  await page.goto("/buscar?q=e2e");
  await expect(card(page, seed.full.title)).toBeVisible();
  await expect(page.getByText(seed.draft.title)).toHaveCount(0);
  await expect(page.getByText(seed.review.title)).toHaveCount(0);
});

test("sin JavaScript la lupa es un enlace a /buscar", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:3001/");
  await page.getByRole("link", { name: es["nav.search"] }).click();
  await expect(page).toHaveURL(/\/buscar$/);
  await expect(page.getByRole("heading", { level: 1, name: es["recipes.heading"] })).toBeVisible();
  await context.close();
});

test("con localStorage bloqueado (cookies desactivadas) el sitio y el buscador siguen funcionando", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("denied", "SecurityError");
      },
    }),
  );
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));

  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const input = await openPanel(page);
  await input.fill(seed.full.title);
  await input.press("Enter");
  await expect(page).toHaveURL(/\/buscar\?q=e2e\+Receta\+completa$/);
  await expect(card(page, seed.full.title)).toBeVisible();

  // Nothing was remembered, and the panel still opens.
  await openPanel(page);
  await expect(page.getByRole("option", { name: new RegExp(es["search.recentLabel"]) })).toHaveCount(0);
  await page.keyboard.press("Escape");

  await page.goto("/recetas");
  await expect(page.getByRole("heading", { level: 1, name: es["recipes.heading"] })).toBeVisible();
  await page.goto(`/recetas/${seed.full.slug}`);
  await expect(page.getByRole("heading", { level: 1, name: seed.full.title })).toBeVisible();
  expect(errors).toEqual([]);
});
