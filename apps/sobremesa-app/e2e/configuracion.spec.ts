import { expect, type Page, test } from "@playwright/test";
import type PocketBase from "pocketbase";
import es from "../messages/es.json" with { type: "json" };
import { adminPb } from "./seed";

// The account menu and the Configuración index (PRD-24): a contributor sees only their own pages and is refused
// the index; a moderator (editor) gets the Administración group and two cards, and the admin-only sections refuse
// them; an admin gets five cards, and every section links back to the index.
const people = {
  reader: { email: "e2e-lector-config@sobremesa.local", name: "e2e Lectora", role: "reader" },
  editor: { email: "e2e-editor-config@sobremesa.local", name: "e2e Editora", role: "editor" },
} as const;
const password = "sobremesa123";

let admin: PocketBase;
const ids: string[] = [];

test.beforeAll(async () => {
  admin = await adminPb();
  for (const person of Object.values(people)) {
    const old = await admin
      .collection("users")
      .getFullList({ filter: admin.filter("email = {:e}", { e: person.email }) });
    await Promise.all(old.map((u) => admin.collection("users").delete(u.id)));
    const user = await admin
      .collection("users")
      .create({ ...person, password, passwordConfirm: password, verified: true });
    ids.push(user.id);
  }
});

test.afterAll(async () => {
  await Promise.all(ids.map((id) => admin.collection("users").delete(id)));
});

async function signIn(page: Page, email: string) {
  await page.goto(`/entrar?next=${encodeURIComponent("/plataforma/guardados")}`);
  await page.getByLabel(es["auth.email"]).fill(email);
  await page.getByLabel(es["auth.password"], { exact: true }).fill(password);
  await page.getByRole("button", { name: es["auth.submitSignIn"] }).click();
  await expect(page).toHaveURL("/plataforma/guardados");
}

async function openMenu(page: Page) {
  await page.getByRole("banner").getByRole("button", { name: es["account.menu"] }).click();
  return page.getByRole("dialog", { name: es["account.menu"] });
}

const cards = (page: Page) =>
  page.getByRole("navigation", { name: es["config.sections"] }).getByRole("heading", { level: 2 });

test("una colaboradora ve solo sus cuatro páginas y Configuración la rechaza", async ({ page }) => {
  await signIn(page, people.reader.email);
  const menu = await openMenu(page);
  await expect(menu.getByText("¡Hola, e2e!")).toBeVisible();
  await expect(menu.getByRole("link")).toHaveText([
    es["account.profile"],
    es["account.recipes"],
    es["account.memories"],
    es["account.saved"],
  ]);
  await expect(menu.getByRole("button", { name: es["account.signOut"] })).toBeVisible();
  await expect(menu.getByText(es["account.admin"])).toHaveCount(0);

  await page.goto("/plataforma/configuracion");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(es["heroSlides.notAuthorized"]);
  await expect(cards(page)).toHaveCount(0);
});

test("un moderador entra a Configuración desde su menú, ve dos tarjetas y las secciones de admin lo rechazan", async ({
  page,
}) => {
  await signIn(page, people.editor.email);
  const menu = await openMenu(page);
  await expect(menu.getByText(es["account.admin"])).toBeVisible();
  await menu.getByRole("link", { name: es["account.configuration"] }).click();
  await expect(page).toHaveURL("/plataforma/configuracion");
  await expect(page.getByText(es["config.role.editor"], { exact: true })).toBeVisible();
  await expect(cards(page)).toHaveText([es["heroSlides.title"], es["faqAdmin.title"]]);

  await page
    .getByRole("navigation", { name: es["config.sections"] })
    .getByRole("link", { name: new RegExp(es["faqAdmin.title"]) })
    .click();
  await expect(page).toHaveURL("/plataforma/preguntas");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(es["faqAdmin.title"]);
  await page.getByRole("link", { name: es["config.back"] }).click();
  await expect(page).toHaveURL("/plataforma/configuracion");

  for (const path of ["/plataforma/legales", "/plataforma/taxonomia", "/plataforma/correos"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(es["heroSlides.notAuthorized"]);
  }
});

test("una admin ve las cinco tarjetas y cada sección regresa al índice", async ({ page }) => {
  await signIn(page, "admin@sobremesa.local");
  const menu = await openMenu(page);
  await menu.getByRole("link", { name: es["account.configuration"] }).click();
  await expect(page.getByText(es["config.role.admin"], { exact: true })).toBeVisible();
  await expect(cards(page)).toHaveText([
    es["heroSlides.title"],
    es["faqAdmin.title"],
    es["legalAdmin.title"],
    es["taxonomyAdmin.title"],
    es["mailAdmin.title"],
  ]);

  for (const path of ["portada", "preguntas", "legales", "taxonomia", "correos"]) {
    await page.goto(`/plataforma/${path}`);
    await expect(page.getByRole("link", { name: es["config.back"] })).toHaveAttribute(
      "href",
      "/plataforma/configuracion",
    );
  }
});
