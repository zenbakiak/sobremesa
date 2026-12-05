import { expect, test } from "@playwright/test";
import type PocketBase from "pocketbase";
import es from "../messages/es.json" with { type: "json" };
import { adminPb } from "./seed";

// The recipe graph (PRD-12, criterion 5). A recipe of its own with two published memories and one draft, so it has
// an album node with 2. Slugs start with "e2e-", so clean() in seed.ts deletes them if the run is cut.
const recipe = { slug: "e2e-receta-grafo", title: "e2e Receta del grafo" };
const memories = [
  { slug: "e2e-grafo-frase-1", kind: "quote", body: "e2e El grafo también se cocina.", status: "published" },
  { slug: "e2e-grafo-frase-2", kind: "quote", body: "e2e Todo se une en la mesa.", status: "published" },
  { slug: "e2e-grafo-borrador", kind: "quote", body: "e2e Esta aún no se ve.", status: "draft" },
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
  for (const { status, ...m } of memories) {
    const note = await admin
      .collection("notes")
      .create({ ...m, recipe: recipeId, status: "draft", author: author.id, signature: "e2e Maru" });
    if (status === "published")
      await admin.collection("notes").update(note.id, { status, published_at: new Date().toISOString() });
  }
});

test.afterAll(async () => {
  await admin.collection("recipes").delete(recipeId); // its notes go with it (or with clean())
  const notes = await admin.collection("notes").getFullList({ filter: 'slug ~ "e2e-grafo-%"' });
  await Promise.all(notes.map((n) => admin.collection("notes").delete(n.id)));
});

const canvas = (page: import("@playwright/test").Page) =>
  page.getByRole("group", { name: es["graph.canvas"] });
const album = `Álbum de ${recipe.title}, Álbum · 2 memorias`;

test("el grafo dibuja recetas y álbumes, y apagar Álbumes los quita", async ({ page }) => {
  await page.goto("/grafo");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(es["graph.title"]);
  await expect(canvas(page).locator('[data-kind="recipe"]').first()).toBeVisible();
  await expect(canvas(page).getByRole("link", { name: `${recipe.title}, Receta` })).toHaveCount(1);
  await expect(canvas(page).getByRole("link", { name: album })).toHaveCount(1);

  const toggle = page
    .getByRole("group", { name: es["graph.filters"] })
    .getByRole("button", { name: "Álbumes" });
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await expect(canvas(page).locator('[data-kind="album"]')).toHaveCount(0);
  await expect(canvas(page).locator('[data-kind="recipe"]').first()).toBeVisible();
});

test("Enter sobre un álbum abre las memorias de su receta", async ({ page }) => {
  await page.goto("/grafo");
  const node = canvas(page).getByRole("link", { name: album });
  await node.focus();
  await expect(page.getByRole("tooltip")).toContainText(`Álbum de ${recipe.title}`);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`/recetas/${recipe.slug}/memorias`);
});

test("la lista alternativa tiene un enlace por receta", async ({ page }) => {
  await page.goto("/grafo");
  await expect(canvas(page).getByRole("link", { name: `${recipe.title}, Receta` })).toHaveCount(1); // drawn
  const recipes = await canvas(page).locator('[data-kind="recipe"]').count();
  const list = page.getByRole("region", { name: es["graph.list"] });
  await expect(list.locator('a[href^="/recetas/"]:not([href$="/memorias"])')).toHaveCount(recipes);
  await expect(list.getByRole("link", { name: recipe.title, exact: true })).toHaveAttribute(
    "href",
    `/recetas/${recipe.slug}`,
  );
  await expect(list.locator(`a[href="/recetas/${recipe.slug}/memorias"]`)).toHaveCount(1);
});
