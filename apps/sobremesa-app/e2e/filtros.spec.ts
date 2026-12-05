import { expect, test, type Page, type Request } from "@playwright/test";
import type PocketBase from "pocketbase";
import es from "../messages/es.json" with { type: "json" };
import { adminPb, seed } from "./seed";

// The filters in the query string (?tipo= of /memorias and the albums, ?terms= of /recetas) show what they say after
// the router prefetched the page. With htmlLimitedBots matching every client (next.config.ts), Next answers each
// prefetch with the whole page and the router keeps it for every query string of that page, so a filter clicked after
// arriving by a link changed the address and nothing else, until SearchSync (components/SearchSync.tsx). Next only
// prefetches in production, so this runs against `next start`: `pnpm build`, then `E2E_START=true pnpm e2e filtros`
// (as navegacion.spec.ts).
test.skip(process.env.E2E_START !== "true", "el router solo precarga con next start (E2E_START=true)");

// A recipe of its own with a memory and a quote, the newest of /memorias. Their slugs start with "e2e-", so clean()
// in seed.ts deletes them if the run is cut.
const recipe = { slug: "e2e-receta-filtros", title: "e2e Receta de los filtros" };
const album = `/recetas/${recipe.slug}/memorias`;
const memory = {
  slug: "e2e-filtros-memoria",
  kind: "memory",
  title: "e2e Las tardes de filtros",
  body: "Mi tía.",
};
const quote = { slug: "e2e-filtros-frase", kind: "quote", body: "e2e Quien filtra, encuentra." };

let admin: PocketBase;
let recipeId: string;

test.beforeAll(async () => {
  admin = await adminPb();
  const old = await admin
    .collection("recipes")
    .getFullList({ filter: admin.filter("slug = {:s}", { s: recipe.slug }) });
  await Promise.all(old.map((r) => admin.collection("recipes").delete(r.id)));
  const notes = await admin.collection("notes").getFullList({ filter: 'slug ~ "e2e-filtros-%"' });
  await Promise.all(notes.map((n) => admin.collection("notes").delete(n.id)));
  const author = await admin
    .collection("users")
    .getFirstListItem(admin.filter("email = {:e}", { e: "admin@sobremesa.local" }));
  recipeId = (await admin.collection("recipes").create({ ...recipe, status: "published", author: author.id }))
    .id;
  for (const m of [memory, quote]) {
    const note = await admin
      .collection("notes")
      .create({ ...m, recipe: recipeId, status: "draft", author: author.id, signature: "e2e Maru" });
    await admin
      .collection("notes")
      .update(note.id, { status: "published", published_at: new Date().toISOString() });
  }
});

test.afterAll(async () => {
  await admin.collection("recipes").delete(recipeId);
  const notes = await admin.collection("notes").getFullList({ filter: 'slug ~ "e2e-filtros-%"' });
  await Promise.all(notes.map((n) => admin.collection("notes").delete(n.id)));
});

// The browser's own calls to PocketBase say nothing about navigation and count against its rate limit.
test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const url of ["**/api/realtime", "**/api/sobremesa/track", "**/api/sobremesa/stats"])
    await page.route(url, (route) => route.abort());
});

/** A path with its query, without the router's `_rsc`, written as URLSearchParams writes it. */
function pathAndQuery(url: URL) {
  const query = new URLSearchParams(url.search);
  query.delete("_rsc");
  return query.size ? `${url.pathname}?${query}` : url.pathname;
}

/** Opens `url` and waits until the router's first prefetch of `target` (a path, with its query if it has one) is over
 *  (finished or aborted: the router aborts the request once it has read it). */
async function openAfterPrefetch(page: Page, url: string, target: string) {
  const wanted = pathAndQuery(new URL(target, "http://x"));
  let done = false;
  const settle = (req: Request) => {
    if (req.headers()["next-router-prefetch"] && pathAndQuery(new URL(req.url())) === wanted) done = true;
  };
  page.on("requestfinished", settle);
  page.on("requestfailed", settle);
  await page.goto(url);
  await expect.poll(() => done).toBe(true);
  page.off("requestfinished", settle);
  page.off("requestfailed", settle);
}

/** Clicks "Frases" and checks it is the active filter. */
async function filterQuotes(page: Page, base: string) {
  await page
    .getByRole("navigation", { name: es["album.filters"] })
    .getByRole("link", { name: es["album.filter.frases"] })
    .click();
  await expect(page).toHaveURL(`${base}?tipo=frases`);
  await expect(
    page
      .getByRole("navigation", { name: es["album.filters"] })
      .getByRole("link", { name: es["album.filter.frases"] }),
  ).toHaveAttribute("aria-current", "page");
}

test("en un álbum al que se llega por un enlace, Frases deja solo las frases", async ({ page }) => {
  await openAfterPrefetch(page, "/memorias", album);
  await page
    .getByRole("region", { name: es["album.boardAll"] })
    .getByRole("link", { name: `Del álbum de ${recipe.title}` })
    .first()
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`El álbum de ${recipe.title}`);
  const board = page.getByRole("region", { name: es["album.board"] });
  await expect(board.locator("article[data-memory]")).toHaveCount(2);

  await filterQuotes(page, album);
  await expect(board.locator("article[data-memory]")).toHaveCount(1);
  await expect(board.getByText(quote.body)).toBeVisible();
});

test("en /memorias, a la que se llega por el menú, Frases quita las memorias", async ({ page }) => {
  await openAfterPrefetch(page, album, "/memorias");
  await page.getByRole("banner").getByRole("link", { name: es["nav.memories"], exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(es["memories.title"]);
  const board = page.getByRole("region", { name: es["album.boardAll"] });
  await expect(board.getByText(memory.title)).toBeVisible();

  await filterQuotes(page, "/memorias");
  await expect(board.getByText(quote.body)).toBeVisible();
  await expect(board.getByText(memory.title)).toHaveCount(0);
});

test("en /recetas, a la que se llega por el menú después de precargar un término, no queda ese filtro", async ({
  page,
}) => {
  const [term] = seed.full.terms;
  await openAfterPrefetch(page, `/recetas/${seed.full.slug}`, `/recetas?terms=${term}`);
  await page.getByRole("banner").getByRole("link", { name: es["nav.ourRecipes"], exact: true }).click();
  await expect(page).toHaveURL("/recetas");
  await expect(page.getByRole("heading", { level: 1, name: es["recipes.heading"] })).toBeVisible();
  await expect(
    page
      .getByRole("navigation", { name: es["recipes.termsNav"] })
      .getByRole("link", { name: es["recipes.all"] }),
  ).toHaveAttribute("aria-current", "page");
});

test("en un álbum filtrado, el visor se queda abierto con la dirección del recuerdo", async ({ page }) => {
  await page.goto(`${album}?tipo=frases`);
  // The viewer writes /memorias/<slug> without loading it; a render of the page asked for then would close it.
  const render = page
    .waitForRequest((req) => !!req.headers()["rsc"] && !req.headers()["next-router-prefetch"], {
      timeout: 2_000,
    })
    .then((req) => req.url())
    .catch(() => null);
  await page.getByRole("button", { name: "Abrir frase de e2e Maru" }).click();
  const viewer = page.getByRole("dialog", { name: es["album.viewer"] });
  await expect(viewer.getByText(quote.body)).toBeVisible();
  await expect(page).toHaveURL(`/memorias/${quote.slug}`);
  expect(await render).toBeNull();
  await expect(viewer).toBeVisible();
});
