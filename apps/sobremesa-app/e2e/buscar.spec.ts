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
  await expect(page.getByRole("heading", { level: 2, name: /encontrada|Recetas \d/ })).toBeVisible();

  await openPanel(page);
  await expect(
    page.getByRole("option", { name: `${es["search.recentLabel"]} ${seed.full.title}` }),
  ).toBeVisible();
});

test("las clasificaciones se combinan con O dentro de una y con Y entre ellas, como la API", async ({
  page,
  request,
}) => {
  const titles = async (terms: string[]) => {
    const res = await request.get(`${PB_URL}/api/sobremesa/search?q=e2e&terms=${terms.join(",")}`);
    return ((await res.json()) as { items: { title: string }[] }).items.map((r) => r.title).sort();
  };
  const [nuevoLeon, coahuila] = [seed.full.terms[0], seed.otherRegion.terms[0]];
  const season = seed.full.terms[1];

  // OR inside "region": checking both regions in the filter form brings both recipes.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/buscar?q=e2e");
  const form = page.getByRole("form", { name: es["search.filters"] });
  await form.locator("summary", { hasText: /^Región$/ }).click();
  await form.locator(`input[value="${nuevoLeon}"]`).check();
  await form.locator(`input[value="${coahuila}"]`).check();
  await form.getByRole("button", { name: es["recipes.apply"] }).click();
  await expect(page).toHaveURL(/q=e2e.*terms=region(:|%3A)nuevo_leon/);
  expect(await titles([nuevoLeon, coahuila])).toEqual([seed.otherRegion.title, seed.full.title].sort());
  await expect(card(page, seed.full.title)).toBeVisible();
  await expect(card(page, seed.otherRegion.title)).toBeVisible();

  // One region only: the other recipe is gone.
  await page.goto(`/buscar?q=e2e&terms=${nuevoLeon}`);
  expect(await titles([nuevoLeon])).toEqual([seed.full.title]);
  await expect(card(page, seed.full.title)).toBeVisible();
  await expect(card(page, seed.otherRegion.title)).toHaveCount(0);

  // AND between "region" and "season": only the recipe with both.
  await page.goto(`/buscar?q=e2e&terms=${coahuila},${season}`);
  expect(await titles([coahuila, season])).toEqual([seed.otherRegion.title]);
  await expect(card(page, seed.otherRegion.title)).toBeVisible();
  await expect(card(page, seed.full.title)).toHaveCount(0);

  await page.goto(`/buscar?q=e2e&terms=${nuevoLeon},season:ano_nuevo_mx`);
  expect(await titles([nuevoLeon, "season:ano_nuevo_mx"])).toEqual([]);
  await expect(page.getByText(es["search.emptyFiltered"])).toBeVisible();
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
    page.getByRole("heading", { level: 2, name: /encontrada|Sin resultados|Recetas \d/ }),
  ).toBeVisible();
  await expect(page.getByText(seed.draft.title)).toHaveCount(0);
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
  await expect(page.getByRole("heading", { level: 1, name: es["search.title"] })).toBeVisible();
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
  await expect(page.getByRole("heading", { level: 1, name: es["recipes.title"] })).toBeVisible();
  await page.goto(`/recetas/${seed.full.slug}`);
  await expect(page.getByRole("heading", { level: 1, name: seed.full.title })).toBeVisible();
  expect(errors).toEqual([]);
});
