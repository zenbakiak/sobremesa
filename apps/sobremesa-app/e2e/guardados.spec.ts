import { expect, test } from "@playwright/test";
import type PocketBase from "pocketbase";
import es from "../messages/es.json" with { type: "json" };
import { adminPb, seed } from "./seed";

// Guardados and Corazones (PRD-11 §9) as a `reader` made here and deleted afterwards (their bookmarks go with them):
// save the complete recipe from its page, give a heart to its seeded memory in the album, and find both.
const reader = {
  email: "e2e-lectora-guardados@sobremesa.local",
  password: "sobremesa123",
  name: "e2e Lectora G",
};
const { slug, title } = seed.full;

let admin: PocketBase;
let readerId: string;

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
});

test.afterAll(async () => {
  await admin.collection("users").delete(readerId);
});

test("guarda una receta y da ♥ a un recuerdo, y los ve en Guardados", async ({ page }) => {
  await page.goto(`/entrar?next=${encodeURIComponent(`/recetas/${slug}`)}`);
  await page.getByLabel(es["auth.email"]).fill(reader.email);
  await page.getByLabel(es["auth.password"], { exact: true }).fill(reader.password);
  await page.getByRole("button", { name: es["auth.submitSignIn"] }).click();
  await expect(page).toHaveURL(`/recetas/${slug}`);

  const save = page.getByRole("button", { name: es["album.save"] });
  await expect(save).toHaveAttribute("aria-pressed", "false");
  await save.click();
  await expect(save).toHaveAttribute("aria-pressed", "true");
  await expect
    .poll(
      async () =>
        (await admin.collection("bookmarks").getFullList({ filter: `user = "${readerId}"` })).length,
    )
    .toBe(1);

  await page.goto(`/recetas/${slug}/memorias`);
  const card = page
    .getByRole("article")
    .filter({ has: page.getByRole("heading", { name: seed.fullMemory.title }) });
  const heart = card.getByRole("button", { name: es["stats.like"] });
  await expect(heart).toHaveAttribute("aria-pressed", "false");
  await heart.click();
  await expect(heart).toHaveAttribute("aria-pressed", "true");

  // From the account menu.
  await page.getByRole("button", { name: es["account.menu"] }).click();
  await page.getByRole("link", { name: es["account.saved"] }).click();
  await expect(page).toHaveURL("/plataforma/guardados");
  const tabs = page.getByRole("navigation", { name: es["saved.tabs"] });
  await expect(tabs.getByRole("link", { name: es["saved.tab.saved"] })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.getByRole("link", { name: new RegExp(title) })).toHaveAttribute(
    "href",
    `/recetas/${slug}`,
  );

  // No memory saved yet: a kind word, not an empty board.
  await page
    .getByRole("navigation", { name: es["saved.types"] })
    .getByRole("link", { name: es["saved.type.notes"] })
    .click();
  await expect(page).toHaveURL("/plataforma/guardados?tipo=recuerdos");
  await expect(page.getByText(es["saved.empty.saved.notes"])).toBeVisible();

  await tabs.getByRole("link", { name: es["saved.tab.hearts"] }).click();
  await expect(page).toHaveURL("/plataforma/guardados?pestana=corazones&tipo=recuerdos");
  const liked = page
    .getByRole("article")
    .filter({ has: page.getByRole("heading", { name: seed.fullMemory.title }) });
  await expect(liked.getByRole("button", { name: es["stats.like"] })).toHaveAttribute("aria-pressed", "true");
  await expect(liked.getByRole("link", { name: es["album.from"].replace("{recipe}", title) })).toBeVisible();
});
