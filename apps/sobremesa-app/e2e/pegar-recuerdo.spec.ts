import { expect, type Page, test } from "@playwright/test";
import type PocketBase from "pocketbase";
import es from "../messages/es.json" with { type: "json" };
import { adminPb, seed } from "./seed";

// "Pegar un recuerdo" (PRD-11 §7) as a `reader`, who can paste memories (decision 9) but not write recipes. The
// reader and their notes are made here and deleted afterwards; the recipe is the seeded complete one.
const reader = { email: "e2e-lectora@sobremesa.local", password: "sobremesa123", name: "e2e Lectora" };
const { slug } = seed.full;
const formUrl = `/plataforma/recetas/${slug}/memorias/new`;
const image = (name: string) => new URL(`../public/${name}`, import.meta.url).pathname;

let admin: PocketBase;
let readerId: string;

test.beforeAll(async () => {
  admin = await adminPb();
  const old = await admin
    .collection("users")
    .getFullList({ filter: admin.filter("email = {:e}", { e: reader.email }) });
  await Promise.all(old.map((u) => admin.collection("users").delete(u.id)));
  const user = await admin.collection("users").create({
    ...reader,
    passwordConfirm: reader.password,
    role: "reader",
    verified: true,
  });
  readerId = user.id;
});

test.afterAll(async () => {
  const notes = await admin
    .collection("notes")
    .getFullList({ filter: admin.filter("author = {:a}", { a: readerId }) });
  await Promise.all(notes.map((n) => admin.collection("notes").delete(n.id)));
  await admin.collection("users").delete(readerId);
});

async function signIn(page: Page) {
  await page.getByLabel(es["auth.email"]).fill(reader.email);
  await page.getByLabel(es["auth.password"], { exact: true }).fill(reader.password);
  await page.getByRole("button", { name: es["auth.submitSignIn"] }).click();
}

const kind = (page: Page, name: string) => page.getByRole("button", { name: new RegExp(`^${name}`) });
const submit = (page: Page) => page.getByRole("button", { name: es["pegarRecuerdo.submit"] }).click();

test("una lectora entra desde la receta, pega una frase y ve que va en camino", async ({ page }) => {
  await page.goto(`/recetas/${slug}`);
  await page.getByRole("link", { name: es["pegarRecuerdo.cta"] }).click();
  await expect(page).toHaveURL(`/entrar?next=${encodeURIComponent(formUrl)}`);
  await signIn(page);
  await expect(page).toHaveURL(formUrl);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(es["pegarRecuerdo.title"]);

  await kind(page, es["pegarRecuerdo.kind.quote"]).click();
  await page.getByLabel(es["pegarRecuerdo.body.quote"]).fill("e2e El caldo no se apura: se acompaña.");
  await page.getByLabel(es["pegarRecuerdo.attribution.quote"]).fill("Mi tía Nena");
  await submit(page);
  await expect(page.getByRole("heading", { name: es["pegarRecuerdo.sentTitle"] })).toBeVisible();
  await expect(page.getByRole("link", { name: es["pegarRecuerdo.back"] }).last()).toHaveAttribute(
    "href",
    `/recetas/${slug}/memorias`,
  );

  const note = await admin
    .collection("notes")
    .getFirstListItem(admin.filter("author = {:a} && kind = 'quote'", { a: readerId }));
  expect(note).toMatchObject({ status: "in_review", attribution: "Mi tía Nena", recipe: expect.any(String) });
});

test("pega una foto con dos imágenes y, de vuelta en borrador, la edita", async ({ page }) => {
  await page.goto(`/entrar?next=${encodeURIComponent(formUrl)}`);
  await signIn(page);
  await expect(page).toHaveURL(formUrl);

  await kind(page, es["pegarRecuerdo.kind.photo_set"]).click();
  await page
    .getByLabel(es["pegarRecuerdo.pickMany"])
    .setInputFiles([image("talavera-mesa.png"), image("inicio-hero.webp")]);
  const alts = page.getByLabel(es["pegarRecuerdo.alt"]);
  await expect(alts).toHaveCount(2);
  await page.getByLabel(es["pegarRecuerdo.caption"]).first().fill("La mesa de Talavera");
  await alts.nth(0).fill("Una mesa con platos de Talavera");
  await alts.nth(1).fill("La cocina al mediodía");
  await submit(page);
  await expect(page.getByRole("heading", { name: es["pegarRecuerdo.sentTitle"] })).toBeVisible();

  const note = await admin
    .collection("notes")
    .getFirstListItem(admin.filter("author = {:a} && kind = 'photo_set'", { a: readerId }));
  expect(note.status).toBe("in_review");
  // As if the reader withdrew it from review: only drafts are edited.
  await admin.collection("notes").update(note.id, { status: "draft" });

  await page.goto(`/plataforma/recetas/${slug}/memorias/${note.id}/edit`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(es["pegarRecuerdo.editTitle"]);
  await expect(kind(page, es["pegarRecuerdo.kind.photo_set"])).toHaveAttribute("aria-pressed", "true");
  await expect(alts).toHaveCount(2);
  await expect(alts.nth(0)).toHaveValue("Una mesa con platos de Talavera");
  // The second image goes first, and the first one leaves.
  await page.getByRole("button", { name: es["pegarRecuerdo.moveUp"].replace("{n}", "2") }).click();
  await expect(alts.nth(0)).toHaveValue("La cocina al mediodía");
  await page.getByRole("button", { name: es["pegarRecuerdo.removeImage"].replace("{n}", "2") }).click();
  await expect(alts).toHaveCount(1);
  await alts.nth(0).fill("La cocina de mi abuela al mediodía");
  await submit(page);
  await expect(page.getByRole("heading", { name: es["pegarRecuerdo.sentTitle"] })).toBeVisible();

  const media = await admin
    .collection("media")
    .getFullList({ filter: admin.filter("note = {:n}", { n: note.id }) });
  expect(media).toHaveLength(1);
  expect(media[0]).toMatchObject({ alt: "La cocina de mi abuela al mediodía", sort: 0 });
  expect((await admin.collection("notes").getOne(note.id)).status).toBe("in_review");
});
