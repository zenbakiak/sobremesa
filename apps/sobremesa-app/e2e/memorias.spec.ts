import { expect, type Page, test } from "@playwright/test";
import type PocketBase from "pocketbase";
import es from "../messages/es.json" with { type: "json" };
import { adminPb, seed } from "./seed";

// Mis memorias and the moderation of a memory with the album's card (PRD-11 §8). A `reader` (decision 9) and their
// memories are made here and deleted afterwards; the admin account of `make setup` moderates.
const reader = {
  email: "e2e-lectora-memorias@sobremesa.local",
  password: "sobremesa123",
  name: "e2e Lectora M",
};
const { slug, title: recipeTitle } = seed.full;
const DRAFT = "e2e Memoria de la lectora";
const QUOTE = "e2e Donde come uno, comen dos.";

let admin: PocketBase;
let readerId: string;
let recipeId: string;

test.beforeAll(async () => {
  admin = await adminPb();
  const old = await admin
    .collection("users")
    .getFullList({ filter: admin.filter("email = {:e}", { e: reader.email }) });
  await Promise.all(old.map((u) => admin.collection("users").delete(u.id)));
  readerId = (
    await admin
      .collection("users")
      .create({ ...reader, passwordConfirm: reader.password, role: "reader", verified: true })
  ).id;
  recipeId = (await admin.collection("recipes").getFirstListItem(admin.filter("slug = {:slug}", { slug })))
    .id;
});

test.afterAll(async () => {
  const notes = await admin
    .collection("notes")
    .getFullList({ filter: admin.filter("author = {:a}", { a: readerId }) });
  await Promise.all(notes.map((n) => admin.collection("notes").delete(n.id)));
  await admin.collection("users").delete(readerId);
});

async function signIn(page: Page, email: string, password: string) {
  await page.getByLabel(es["auth.email"]).fill(email);
  await page.getByLabel(es["auth.password"], { exact: true }).fill(password);
  await page.getByRole("button", { name: es["auth.submitSignIn"] }).click();
}

test("una lectora ve Mis memorias con la receta de su recuerdo y lo edita desde ahí", async ({ page }) => {
  const note = await admin.collection("notes").create({
    recipe: recipeId,
    author: readerId,
    kind: "memory",
    title: DRAFT,
    body: "Mi abuela lo servía en cazuela.",
    status: "draft",
  });

  await page.goto("/entrar?next=%2Fplataforma%2Fmemorias");
  await signIn(page, reader.email, reader.password);
  await expect(page).toHaveURL("/plataforma/memorias");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(es["myMemories.title"]);
  await expect(page.getByRole("link", { name: /Agregar/ })).toHaveCount(0);

  const row = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: DRAFT }) });
  await expect(row.getByText(es["album.kind.memory"], { exact: true })).toBeVisible();
  await expect(row.getByText(es["recipeStatus.draft"], { exact: true })).toBeVisible();
  await expect(
    row.getByRole("link", { name: es["album.from"].replace("{recipe}", recipeTitle) }),
  ).toHaveAttribute("href", `/recetas/${slug}/memorias`);

  // The editor of PRD-07 sends to the album's form.
  await page.goto(`/plataforma/memorias/${note.id}/editar`);
  const editUrl = `/plataforma/recetas/${slug}/memorias/${note.id}/edit`;
  await expect(page).toHaveURL(editUrl);

  await page.goto("/plataforma/memorias");
  await row.getByRole("link", { name: es["myRecipes.edit"] }).click();
  await expect(page).toHaveURL(editUrl);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(es["pegarRecuerdo.editTitle"]);
  await page.getByLabel(es["pegarRecuerdo.body.memory"]).fill("Mi abuela lo servía en cazuela de barro.");
  await page.getByRole("button", { name: es["pegarRecuerdo.submit"] }).click();
  await expect(page.getByRole("heading", { name: es["pegarRecuerdo.sentTitle"] })).toBeVisible();
  expect(await admin.collection("notes").getOne(note.id)).toMatchObject({
    status: "in_review",
    body: "Mi abuela lo servía en cazuela de barro.",
  });

  // Mis recetas stays closed to a reader.
  await page.goto("/plataforma/recetas");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(es["platform.readerTitle"]);
});

test("un editor aprueba una frase viendo la tarjeta del álbum", async ({ page }) => {
  const note = await admin.collection("notes").create({
    recipe: recipeId,
    author: readerId,
    kind: "quote",
    body: QUOTE,
    attribution: "Mi tía Nena",
    status: "draft",
  });
  await admin.collection("notes").update(note.id, { status: "in_review" });

  await page.goto(`/entrar?next=${encodeURIComponent(`/plataforma/moderacion/memorias/${note.id}`)}`);
  await signIn(page, "admin@sobremesa.local", "sobremesa123");
  const card = page.locator(`[data-memory="${note.id}"]`);
  await expect(card.getByText(QUOTE)).toBeVisible();
  await expect(card.getByText("Mi tía Nena")).toBeVisible();
  await expect(card.getByText(reader.name)).toBeVisible();
  await expect(card.getByRole("button", { name: es["stats.like"] })).toHaveCount(0);
  await expect(page.getByRole("region", { name: es["moderation.memoryPrivate"] })).toContainText(recipeTitle);

  await page.getByRole("button", { name: es["moderation.approve"] }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: es["moderation.approveConfirm"] }).click();
  await expect(page).toHaveURL("/plataforma/moderacion/memorias");
  expect((await admin.collection("notes").getOne(note.id)).status).toBe("published");

  await page.goto(`/recetas/${slug}/memorias?tipo=frases`);
  await expect(page.getByText(QUOTE)).toBeVisible();
});
