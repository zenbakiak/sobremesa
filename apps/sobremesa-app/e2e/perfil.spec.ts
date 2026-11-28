import { expect, type Page, test } from "@playwright/test";
import PocketBase from "pocketbase";
import es from "../messages/es.json" with { type: "json" };
import { adminPb, PB_URL, seed } from "./seed";

// A public profile (PRD-17) of a cook made here and deleted afterwards: 25 published recipes (two pages of 24, dated
// in the past so they don't take the home's or /recetas' first places), a draft, a published memory signed with
// someone else's name and a heart on the seeded complete recipe (whose author is another person).
const cook = {
  email: "e2e-cocinera-perfil@sobremesa.local",
  password: "sobremesa123",
  name: "e2e Cocinera Perfil",
  bio: "Cocinera de prueba.\nGuarda las recetas de su familia.",
};
const recipeTitle = (n: number) => `e2e Perfil receta ${String(n).padStart(2, "0")}`;
const draftTitle = "e2e Perfil receta en borrador";
const memory = { slug: "e2e-perfil-memoria", title: "e2e Perfil memoria", signature: "La tía Chela" };

let admin: PocketBase;
let cookId: string;
let fullId: string;

/** The cook's own client, to give and take back the heart as she would. */
async function cookPb() {
  const pb = new PocketBase(PB_URL);
  await pb.collection("users").authWithPassword(cook.email, cook.password);
  return pb;
}

const like = async (liked: boolean) =>
  (await cookPb()).send("/api/sobremesa/like", {
    method: "POST",
    body: { target: `recipes/${fullId}`, liked },
  });

test.beforeAll(async () => {
  admin = await adminPb();
  const old = await admin
    .collection("users")
    .getFullList({ filter: admin.filter("email = {:e}", { e: cook.email }) });
  for (const u of old) await removeCook(u.id);
  cookId = (
    await admin
      .collection("users")
      .create({ ...cook, passwordConfirm: cook.password, role: "author", verified: true })
  ).id;
  for (let n = 1; n <= 25; n++)
    await admin.collection("recipes").create({
      slug: `e2e-perfil-receta-${n}`,
      title: recipeTitle(n),
      status: "published",
      published_at: `2020-01-${String(n).padStart(2, "0")} 12:00:00.000Z`,
      author: cookId,
    });
  await admin
    .collection("recipes")
    .create({ slug: "e2e-perfil-borrador", title: draftTitle, status: "draft", author: cookId });
  const first = await admin
    .collection("recipes")
    .getFirstListItem(admin.filter("slug = {:s}", { s: "e2e-perfil-receta-1" }));
  await admin.collection("notes").create({
    ...memory,
    body: "Los domingos de tamales.",
    kind: "memory",
    status: "published",
    published_at: "2020-02-01 12:00:00.000Z",
    recipe: first.id,
    author: cookId,
  });
  fullId = (
    await admin.collection("recipes").getFirstListItem(admin.filter("slug = {:s}", { s: seed.full.slug }))
  ).id;
  await like(true);
});

/** Her recipes and memories go first (they point to her), then the account. */
async function removeCook(id: string) {
  for (const name of ["notes", "recipes"]) {
    const items = await admin.collection(name).getFullList({ filter: `author = "${id}"`, fields: "id" });
    for (const r of items) await admin.collection(name).delete(r.id);
  }
  await admin.collection("users").delete(id);
}

test.afterAll(async () => {
  await like(false); // the complete recipe keeps the hearts it had
  await removeCook(cookId);
});

async function signIn(page: Page, next: string) {
  await page.goto(`/entrar?next=${encodeURIComponent(next)}`);
  await page.getByLabel(es["auth.email"]).fill(cook.email);
  await page.getByLabel(es["auth.password"], { exact: true }).fill(cook.password);
  await page.getByRole("button", { name: es["auth.submitSignIn"] }).click();
  await expect(page).toHaveURL(next);
}

const section = (page: Page, name: string) => page.getByRole("region", { name });

test("muestra el nombre, los contadores y sus recetas publicadas, sin borradores, por páginas", async ({
  page,
}) => {
  await page.goto(`/perfil/${cookId}`);
  await expect(page.getByRole("heading", { level: 1, name: cook.name })).toBeVisible();
  const counts = page.getByRole("list", { name: `Números de ${cook.name}` });
  await expect(counts).toContainText("25 recetas");
  await expect(counts).toContainText("0 likes");
  await expect(page.getByText("Guarda las recetas de su familia.")).toBeVisible();
  await expect(page.getByRole("link", { name: es["perfil.edit"] })).toHaveCount(0);
  await expect(page.getByText(/Agregar receta/)).toHaveCount(0);

  const tabs = page.getByRole("navigation", { name: es["perfil.sections"] });
  await expect(tabs.getByRole("link", { name: es["perfil.section.recipes"] })).toHaveAttribute(
    "aria-current",
    "page",
  );
  const recipes = section(page, es["perfil.section.recipes"]);
  const cards = recipes.getByRole("link", { name: /^e2e Perfil receta \d+$/ });
  await expect(cards).toHaveCount(24);
  await expect(recipes.getByRole("link", { name: recipeTitle(25) })).toBeVisible(); // newest first
  await expect(page.getByText(draftTitle)).toHaveCount(0);

  await page.getByRole("link", { name: es["recipes.next"] }).click();
  await expect(page).toHaveURL(`/perfil/${cookId}?page=2`);
  await expect(page.getByText("Página 2 de 2")).toBeVisible();
  await expect(cards).toHaveCount(1);
  await expect(recipes.getByRole("link", { name: recipeTitle(1) })).toBeVisible();

  await page.goto(`/perfil/${cookId}/mis-recetas`);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    new RegExp(`/perfil/${cookId}$`),
  );
});

test("Memorias muestra su recuerdo con el formato del álbum y la firma lleva a su perfil", async ({
  page,
}) => {
  await page.goto(`/perfil/${cookId}`);
  await page
    .getByRole("navigation", { name: es["perfil.sections"] })
    .getByRole("link", { name: es["perfil.section.memories"] })
    .click();
  await expect(page).toHaveURL(`/perfil/${cookId}/memorias`);
  const card = page.getByRole("article").filter({ has: page.getByRole("heading", { name: memory.title }) });
  await expect(card).toBeVisible();
  await expect(card.locator("[data-tape]")).toHaveCount(1);
  await expect(card.getByRole("link", { name: memory.signature })).toHaveAttribute(
    "href",
    `/perfil/${cookId}`,
  );
  await card.getByRole("button", { name: /Abrir/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page).toHaveURL(`/memorias/${memory.slug}`);
});

test("Favoritos muestra la receta con corazón, el autor lleva a su perfil y se ocultan al apagar el interruptor", async ({
  page,
  browser,
}) => {
  const favorites = `/perfil/${cookId}/favoritos`;
  await page.goto(favorites);
  const list = section(page, es["perfil.section.favorites"]);
  await expect(list.getByRole("link", { name: seed.full.title })).toBeVisible();
  const full = await admin.collection("recipes").getOne(fullId);
  await list.getByRole("link", { name: (await admin.collection("users").getOne(full.author)).name }).click();
  await expect(page).toHaveURL(`/perfil/${full.author}`);

  await signIn(page, "/cuenta/configuracion");
  const toggle = page.getByRole("switch", { name: es["settings.showFavorites"] });
  await expect(toggle).toBeChecked();
  await toggle.click();
  await page.getByRole("button", { name: es["form.save"] }).click();
  await expect(page.getByRole("status")).toHaveText(es["form.saved"]);

  // The owner still sees them, told they are hidden.
  await page.goto(favorites);
  await expect(list.getByRole("link", { name: seed.full.title })).toBeVisible();
  await expect(page.getByRole("link", { name: es["perfil.privateOwnerLink"] })).toBeVisible();

  // Anyone else is told they are private.
  const other = await browser.newPage();
  await other.goto(favorites);
  await expect(other.getByText(`Los favoritos de ${cook.name} son privados.`)).toBeVisible();
  await expect(other.getByRole("link", { name: seed.full.title })).toHaveCount(0);
  await other.close();
});

test("un id que no es de nadie es 404", async ({ page }) => {
  const res = await page.goto("/perfil/noexiste1234567");
  expect(res?.status()).toBe(404);
});
