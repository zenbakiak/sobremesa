import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import type PocketBase from "pocketbase";
import es from "../messages/es.json" with { type: "json" };
import { adminPb } from "./seed";

// The album of a recipe, /memorias and a memory's own page (PRD-11 §4 and §6). A recipe of its own with four
// published memories, newest first: a quote, a photo with two images, a memory and another quote. Their slugs start
// with "e2e-", so clean() in seed.ts deletes them if the run is cut.
const recipe = { slug: "e2e-receta-album", title: "e2e Receta del álbum" };
const album = `/recetas/${recipe.slug}/memorias`;
const minutesAgo = (n: number) => new Date(Date.now() - n * 60_000).toISOString();
const memories = [
  { slug: "e2e-album-frase-nueva", kind: "quote", body: "e2e El caldo no se apura: se acompaña." },
  { slug: "e2e-album-foto", kind: "photo_set", body: "" },
  { slug: "e2e-album-memoria", kind: "memory", title: "e2e Los domingos de caldo", body: "Mi abuela." },
  { slug: "e2e-album-frase-vieja", kind: "quote", body: "e2e Al machacado se le habla bonito." },
];
const images = [
  { file: "talavera-mesa.png", type: "image/png", alt: "Una mesa con platos de Talavera" },
  { file: "inicio-hero.webp", type: "image/webp", alt: "La cocina al mediodía" },
];

let admin: PocketBase;
let recipeId: string;

test.beforeAll(async () => {
  admin = await adminPb();
  const old = await admin
    .collection("recipes")
    .getFullList({ filter: admin.filter("slug = {:s}", { s: recipe.slug }) });
  await Promise.all(old.map((r) => admin.collection("recipes").delete(r.id)));
  const author = await admin
    .collection("users")
    .getFirstListItem(admin.filter("email = {:e}", { e: "admin@sobremesa.local" }));
  recipeId = (await admin.collection("recipes").create({ ...recipe, status: "published", author: author.id }))
    .id;
  for (const [i, m] of memories.entries()) {
    // Files only go into drafts; then it is published with its date.
    const note = await admin
      .collection("notes")
      .create({ ...m, recipe: recipeId, status: "draft", author: author.id, signature: "e2e Maru" });
    if (m.kind === "photo_set")
      for (const [sort, img] of images.entries()) {
        const form = new FormData();
        const bytes = await readFile(new URL(`../public/${img.file}`, import.meta.url));
        form.append("file", new File([bytes], img.file, { type: img.type }));
        for (const [k, v] of Object.entries({ note: note.id, alt: img.alt, sort: String(sort) }))
          form.append(k, v);
        await admin.collection("media").create(form);
      }
    await admin.collection("notes").update(note.id, { status: "published", published_at: minutesAgo(i + 1) });
  }
});

test.afterAll(async () => {
  await admin.collection("recipes").delete(recipeId); // its notes go with it (or with clean())
  const notes = await admin.collection("notes").getFullList({ filter: 'slug ~ "e2e-album-%"' });
  await Promise.all(notes.map((n) => admin.collection("notes").delete(n.id)));
});

const cards = (page: Page) => page.locator("article[data-memory]");
const board = (page: Page) => page.getByRole("region", { name: es["album.board"] });

test("en el álbum, filtrar por Frases deja solo las frases y cambia la dirección", async ({ page }) => {
  await page.goto(album);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`El álbum de ${recipe.title}`);
  await expect(page.getByText("4 recuerdos de 1 persona")).toBeVisible();
  await expect(cards(page)).toHaveCount(4);

  await page
    .getByRole("navigation", { name: es["album.filters"] })
    .getByRole("link", { name: "Frases" })
    .click();
  await expect(page).toHaveURL(`${album}?tipo=frases`);
  await expect(page.getByRole("link", { name: "Frases" })).toHaveAttribute("aria-current", "page");
  await expect(cards(page)).toHaveCount(2);
  await expect(board(page).getByRole("img", { name: es["album.kind.quote"] })).toHaveCount(2);
  await expect(board(page).getByText(memories[0].body)).toBeVisible();
  await expect(board(page).getByText(memories[3].body)).toBeVisible();
});

test("el álbum se carga con una sola lectura de la lista: ninguna tarjeta pide su ♥", async ({ page }) => {
  const reads: string[] = [];
  page.on("request", (r) => {
    const path = new URL(r.url()).pathname;
    if (/^\/api\/(sobremesa\/(memories|stats)|collections\/bookmarks)/.test(path)) reads.push(path);
  });
  await page.goto(album);
  await expect(cards(page)).toHaveCount(4);
  await page.waitForLoadState("networkidle");
  expect(reads).toEqual(["/api/sobremesa/memories"]);
});

test("el visor abre una tarjeta, pasa a la anterior y recargar da su página", async ({ page }) => {
  await page.goto(album);
  await page.getByRole("button", { name: "Abrir frase de e2e Maru" }).first().click();
  const viewer = page.getByRole("dialog", { name: es["album.viewer"] });
  await expect(viewer.getByText(memories[0].body)).toBeVisible();
  await expect(page).toHaveURL(`/memorias/${memories[0].slug}`);

  await viewer.getByRole("button", { name: es["album.older"] }).click();
  await expect(page).toHaveURL(`/memorias/${memories[1].slug}`);
  await expect(viewer.getByRole("img", { name: images[0].alt })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Foto de e2e Maru");
  const card = cards(page);
  await expect(card).toHaveCount(1);
  await expect(card.getByRole("img", { name: images[0].alt })).toBeVisible();
  await expect(card.getByRole("link", { name: `Del álbum de ${recipe.title}` })).toHaveAttribute(
    "href",
    album,
  );
});

test("una foto con dos imágenes muestra dos puntos y el segundo cambia la imagen", async ({ page }) => {
  await page.goto(`${album}?tipo=fotos`);
  const card = cards(page);
  await expect(card).toHaveCount(1);
  const dots = card.getByRole("group", { name: es["album.images"] }).getByRole("button");
  await expect(dots).toHaveCount(2);
  await expect(card.getByRole("img", { name: images[0].alt })).toBeVisible();
  await dots.nth(1).click();
  await expect(card.getByRole("img", { name: images[1].alt })).toBeVisible();
  await expect(card.getByRole("img", { name: images[0].alt })).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(0); // the dots don't open the viewer
});

test("/memorias junta los álbumes y cada tarjeta dice de cuál viene", async ({ page }) => {
  await page.goto("/memorias");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(es["memories.title"]);
  const region = page.getByRole("region", { name: es["album.boardAll"] });
  await expect(region.getByRole("link", { name: `Del álbum de ${recipe.title}` }).first()).toHaveAttribute(
    "href",
    album,
  );
  await expect(page.getByText(es["memories.howToPaste"])).toBeVisible();
});

test("un álbum de una receta que no existe es 404", async ({ page }) => {
  const res = await page.goto("/recetas/e2e-no-existe/memorias");
  expect(res?.status()).toBe(404);
  expect((await page.goto("/memorias/e2e-no-existe"))?.status()).toBe(404);
});

// A long album (25 quotes: a page of 20 and one of 5), to see that the cards don't ask for their ♥ or Guardar one by
// one even when the end of the board is in view while the first page is read again in the browser.
test.describe("un álbum de dos páginas", () => {
  const long = { slug: "e2e-receta-album-larga", title: "e2e Receta del álbum largo" };
  const longAlbum = `/recetas/${long.slug}/memorias`;
  let longId: string;

  test.beforeAll(async () => {
    const author = await admin
      .collection("users")
      .getFirstListItem(admin.filter("email = {:e}", { e: "admin@sobremesa.local" }));
    const old = await admin
      .collection("recipes")
      .getFullList({ filter: admin.filter("slug = {:s}", { s: long.slug }) });
    await Promise.all(old.map((r) => admin.collection("recipes").delete(r.id)));
    longId = (await admin.collection("recipes").create({ ...long, status: "published", author: author.id }))
      .id;
    for (let i = 1; i <= 25; i++)
      await admin.collection("notes").create({
        slug: `e2e-album-larga-${i}`,
        kind: "quote",
        body: `e2e Frase ${i}`,
        recipe: longId,
        author: author.id,
        signature: "e2e Maru",
        status: "published",
        published_at: minutesAgo(10 + i),
      });
  });

  test.afterAll(async () => {
    await admin.collection("recipes").delete(longId);
  });

  /** The reads of the list and of each card, by kind. */
  function countReads(page: Page) {
    const reads = { memories: 0, next: 0, stats: 0, bookmarks: 0 };
    page.on("request", (r) => {
      const url = new URL(r.url());
      if (url.pathname === "/api/sobremesa/memories")
        reads[url.searchParams.has("before") ? "next" : "memories"]++;
      else if (url.pathname === "/api/sobremesa/stats") reads.stats++;
      else if (url.pathname.startsWith("/api/collections/bookmarks")) reads.bookmarks++;
    });
    return reads;
  }

  const bottom = async (page: Page) => {
    await expect(cards(page)).toHaveCount(25);
    await page.waitForLoadState("networkidle");
  };

  test("en una ventana alta, la segunda página llega sin consultas por tarjeta (álbum y /memorias)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 2600 });
    const reads = countReads(page);
    await page.goto(longAlbum);
    await bottom(page);
    expect(reads).toEqual({ memories: 1, next: 1, stats: 0, bookmarks: 0 });

    const all = countReads(page);
    await page.goto("/memorias");
    await expect(cards(page).nth(20)).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(all).toMatchObject({ memories: 1, stats: 0, bookmarks: 0 });
    expect(all.next).toBeGreaterThanOrEqual(1);
  });

  // The server renders the board in 3 columns: on a phone the browser restores the scroll on that shorter page and,
  // once it is dealt into 1 column, the end is far below. So it scrolls to the end again on the browser's layout.
  for (const { columns, ...size } of [
    { width: 1440, height: 900, columns: 3 },
    { width: 402, height: 874, columns: 1 },
  ])
    test(`a ${size.width} px, recargar con el final a la vista no pide el ♥ de cada tarjeta`, async ({
      page,
    }) => {
      await page.setViewportSize(size);
      await page.goto(longAlbum);
      await page.getByRole("button", { name: es["album.loadMore"] }).click();
      await bottom(page);
      const toEnd = () => page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await toEnd();
      const reads = countReads(page);
      await page.reload();
      await expect(board(page).locator("[data-column]")).toHaveCount(columns);
      await toEnd();
      await bottom(page);
      expect(reads).toEqual({ memories: 1, next: 1, stats: 0, bookmarks: 0 });
    });

  test("con sesión, recargar al fondo no pide el ♥ ni el Guardar de cada tarjeta", async ({ page }) => {
    await page.goto(`/entrar?next=${encodeURIComponent(longAlbum)}`);
    await page.getByLabel(es["auth.email"]).fill("admin@sobremesa.local");
    await page.getByLabel(es["auth.password"], { exact: true }).fill("sobremesa123");
    await page.getByRole("button", { name: es["auth.submitSignIn"] }).click();
    await expect(page).toHaveURL(longAlbum);
    await page.getByRole("button", { name: es["album.loadMore"] }).click();
    await bottom(page);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const reads = countReads(page);
    await page.reload();
    await bottom(page);
    expect(reads).toEqual({ memories: 1, next: 1, stats: 0, bookmarks: 0 });
  });
});
