import { expect, test, type Page } from "@playwright/test";
import type PocketBase from "pocketbase";
import es from "../messages/es.json" with { type: "json" };
import { adminPb } from "./seed";

// /plataforma/taxonomia (issues #152 and #154): a taxonomy of its own with two values, one used by a recipe and a
// memory, to move those uses to the other, delete the first, add a value, take the other off the recipe and the
// memory, and create and delete a taxonomy. Each taxonomy is an accordion item, opened before using it. Its records start
// with "e2e", so clean() deletes the recipe and the memory if the run is cut, and beforeAll the taxonomies.
const taxonomy = "e2e Ocasión";
const used = "e2e Fiesta";
const target = "e2e Diario";
const recipe = { slug: "e2e-receta-taxonomia", title: "e2e Receta de la taxonomía" };
const memory = {
  slug: "e2e-memoria-taxonomia",
  kind: "memory",
  title: "e2e Memoria de la taxonomía",
  body: "Mi tía.",
};

const say = (key: keyof typeof es, name: string) => es[key].replace("{name}", name);

let admin: PocketBase;

/** Deletes the recipe, the memory, and the "e2e" taxonomies with their values. */
async function cleanUp() {
  for (const [name, slug] of [
    ["notes", memory.slug],
    ["recipes", recipe.slug],
  ]) {
    const old = await admin
      .collection(name)
      .getFullList({ filter: admin.filter("slug = {:slug}", { slug }) });
    await Promise.all(old.map((r) => admin.collection(name).delete(r.id)));
  }
  const taxonomies = await admin.collection("taxonomies").getFullList();
  for (const tx of taxonomies.filter((x) => String(x.name?.es).startsWith("e2e"))) {
    const terms = await admin
      .collection("terms")
      .getFullList({ filter: admin.filter("taxonomy = {:id}", { id: tx.id }) });
    await Promise.all(terms.map((t) => admin.collection("terms").delete(t.id)));
    await admin.collection("taxonomies").delete(tx.id);
  }
}

test.beforeAll(async () => {
  admin = await adminPb();
  await cleanUp();
  const tx = await admin.collection("taxonomies").create({ name: { es: taxonomy }, multiple: true });
  const from = await admin.collection("terms").create({ taxonomy: tx.id, name: { es: used } });
  await admin.collection("terms").create({ taxonomy: tx.id, name: { es: target } });
  const author = await admin
    .collection("users")
    .getFirstListItem(admin.filter("email = {:e}", { e: "admin@sobremesa.local" }));
  const r = await admin
    .collection("recipes")
    .create({ ...recipe, status: "draft", author: author.id, terms: [from.id] });
  await admin
    .collection("notes")
    .create({ ...memory, recipe: r.id, status: "draft", author: author.id, terms: [from.id] });
});

test.afterAll(async () => {
  await cleanUp();
});

/** Opens the accordion item of taxonomy `name` and answers its content. */
async function expand(page: Page, name: string) {
  const trigger = page.getByRole("button", { name, exact: true });
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await trigger.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  return page.getByRole("region", { name, exact: true });
}

async function open(page: Page) {
  await page.goto("/entrar?next=%2Fplataforma%2Ftaxonomia");
  await page.getByLabel(es["auth.email"]).fill("admin@sobremesa.local");
  await page.getByLabel(es["auth.password"], { exact: true }).fill("sobremesa123");
  await page.getByRole("button", { name: es["auth.submitSignIn"] }).click();
  await expect(page).toHaveURL("/plataforma/taxonomia");
  return expand(page, taxonomy);
}

test("mueve lo de un valor a otro de su clasificación, lo borra, agrega otro y quita el destino de todo", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const section = await open(page);
  const row = (name: string) =>
    section.getByRole("listitem").filter({ has: page.getByLabel(name, { exact: true }) });
  await expect(row(used)).toContainText("1 receta, 1 memoria");
  await expect(section.getByRole("button", { name: say("taxonomyAdmin.deleteTermOf", used) })).toBeDisabled();
  await expect(
    section.getByRole("button", { name: say("taxonomyAdmin.deleteTaxonomyOf", taxonomy) }),
  ).toBeDisabled();

  await section.getByRole("button", { name: say("taxonomyAdmin.moveOf", used) }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(es["taxonomyAdmin.moveSearch"]).fill("diario");
  await dialog.getByRole("radio", { name: target }).check();
  await dialog.getByRole("button", { name: es["taxonomyAdmin.moveConfirm"] }).click();
  await expect(page.getByText("Se movió lo asociado: 1 receta y 1 memoria.")).toBeVisible();
  await expect(row(target)).toContainText("1 receta, 1 memoria");
  await expect(row(used)).toContainText("0 recetas, 0 memorias");

  await section.getByRole("button", { name: say("taxonomyAdmin.deleteTermOf", used) }).click();
  await page.getByRole("button", { name: es["taxonomyAdmin.deleteConfirm"] }).click();
  await expect(page.getByText(es["taxonomyAdmin.termDeleted"])).toBeVisible();
  await expect(section.getByLabel(used, { exact: true })).toHaveCount(0);

  await section.getByRole("button", { name: say("taxonomyAdmin.newTermIn", taxonomy) }).click();
  await dialog.getByLabel(es["taxonomyAdmin.termName"]).fill("e2e Posada");
  await dialog.getByLabel(es["taxonomyAdmin.synonyms"]).fill("navidad, aguinaldo");
  await dialog.getByRole("button", { name: es["taxonomyAdmin.createTerm"] }).click();
  await expect(row("e2e Posada")).toContainText("navidad, aguinaldo");

  const moved = await admin
    .collection("recipes")
    .getFirstListItem(admin.filter("slug = {:s}", { s: recipe.slug }), {
      expand: "terms",
    });
  expect(moved.expand?.terms.map((t: { name: { es: string } }) => t.name.es)).toEqual([target]);

  await section.getByRole("button", { name: say("taxonomyAdmin.clearOf", target) }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toContainText("1 receta, 1 memoria");
  await confirm.getByRole("button", { name: es["taxonomyAdmin.clearConfirm"] }).click();
  await expect(page.getByText(`Se quitó «${target}» de 1 receta y 1 memoria.`)).toBeVisible();
  await expect(row(target)).toContainText("0 recetas, 0 memorias");
  await expect(section.getByRole("button", { name: say("taxonomyAdmin.clearOf", target) })).toHaveCount(0);
  for (const [name, slug] of [
    ["recipes", recipe.slug],
    ["notes", memory.slug],
  ]) {
    const record = await admin.collection(name).getFirstListItem(admin.filter("slug = {:s}", { s: slug }));
    expect(record.terms).toEqual([]);
  }
});

test("crea una clasificación y la borra mientras no tiene valores", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: es["taxonomyAdmin.newTaxonomy"] }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(es["taxonomyAdmin.taxonomyName"]).fill("e2e Nueva");
  await dialog.getByLabel(es["taxonomyAdmin.multiple"]).check();
  await dialog.getByRole("button", { name: es["taxonomyAdmin.createTaxonomy"] }).click();
  const section = await expand(page, "e2e Nueva");
  await expect(section).toContainText(es["taxonomyAdmin.isMultiple"]);
  await section.getByRole("button", { name: say("taxonomyAdmin.deleteTaxonomyOf", "e2e Nueva") }).click();
  await page.getByRole("button", { name: es["taxonomyAdmin.deleteConfirm"] }).click();
  await expect(section).toHaveCount(0);
});

for (const width of [402, 1440]) {
  test(`a ${width} px la taxonomía no desborda`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const section = await open(page);
    await expect(section).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });
}
