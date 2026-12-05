import { fileURLToPath } from "node:url";
import { expect, type Page, test } from "@playwright/test";
import type PocketBase from "pocketbase";
import es from "../messages/es.json" with { type: "json" };
import { adminPb, seed } from "./seed";

// A recipe written with the stepper (PRD-07 §3) by the admin account of `make setup`. It has no slug until it is
// sent ("e2e …" title: clean() in seed.ts deletes it either way).
const TITLE = "e2e Receta del stepper";
const cover = fileURLToPath(new URL("../public/inicio-hero.webp", import.meta.url));

// One superuser session per file: authenticating on every poll attempt runs into PocketBase's rate limit (429).
let pb: PocketBase;

test.beforeAll(async () => {
  pb = await adminPb();
});

async function signIn(page: Page) {
  await page.getByLabel(es["auth.email"]).fill("admin@sobremesa.local");
  await page.getByLabel(es["auth.password"], { exact: true }).fill("sobremesa123");
  await page.getByRole("button", { name: es["auth.submitSignIn"] }).click();
}

/** What the server has stored of the recipe, read as superuser. */
async function stored(id: string) {
  return pb.collection("recipes").getOne(id);
}

// Visible only: with cacheComponents, Next keeps a route left behind (e.g. /new) mounted but hidden.
const openStep = (page: Page) => page.locator('li[aria-current="step"]').filter({ visible: true });

/** The id of a term of the seeded taxonomy ("taxonomy:key"). */
async function termId(ref: string) {
  const [taxonomy, key] = ref.split(":");
  const term = await pb
    .collection("terms")
    .getFirstListItem(pb.filter("key = {:key} && taxonomy.key = {:taxonomy}", { key, taxonomy }));
  return term.id;
}

test("un autor escribe una receta paso a paso, recarga a la mitad, sigue donde iba y la envía a revisión", async ({
  page,
}) => {
  await page.goto("/plataforma/recetas/new");
  await expect(page).toHaveURL(/\/entrar\?next=/);
  await signIn(page);
  await expect(page).toHaveURL("/plataforma/recetas/new");
  await expect(page.getByRole("note")).toContainText(es["recipeForm.tipsTitle"]);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(es["recipeForm.newTitle"]);

  // Step 1: the draft exists once it has a title, and the URL becomes its /editar without reloading.
  await page.getByLabel(es["recipeForm.title"]).fill(TITLE);
  await expect(page).toHaveURL(/\/plataforma\/recetas\/\w+\/editar$/);
  const id = page.url().split("/").at(-2)!;
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(es["recipeForm.editTitle"]);
  await page.getByLabel(es["recipeForm.region"]).selectOption({ label: seed.full.termName });
  // Servings stay at the default 1, untouched: it has to reach the server anyway.
  await page.getByRole("button", { name: es["recipeForm.next"] }).click();
  await expect(openStep(page)).toContainText(es["recipeForm.step2.title"]);

  // Step 2, with the cover photo; moving on saves everything and the step.
  await page
    .getByLabel(es["recipeForm.ingredients"])
    .fill("#### Salsa\n2 cucharadas de azúcar\n500 g de harina de trigo");
  await page.getByLabel(es["recipeForm.instructions"]).fill("Mezclar todo y hornear 30 minutos.");
  await page.getByLabel(es["recipeForm.cover"]).setInputFiles(cover);
  await expect(
    page.getByAltText(es["recipeForm.photoPreview"].replace("{label}", es["recipeForm.cover"])),
  ).toBeVisible();
  await page.getByRole("button", { name: es["recipeForm.next"] }).click();
  await expect(openStep(page)).toContainText(es["recipeForm.step3.title"]);
  await expect
    .poll(async () => {
      const r = await stored(id);
      return [r.wizard_step, r.servings, !!r.cover, r.ingredient_lines?.[0]?.group];
    })
    .toEqual([3, 1, true, "Salsa"]);

  // Reloading opens the same step, with what was saved.
  await page.reload();
  await expect(openStep(page)).toContainText(es["recipeForm.step3.title"]);
  await page.getByRole("button", { name: es["recipeForm.step2.title"] }).click();
  await expect(page.getByLabel(es["recipeForm.instructions"])).toHaveValue(
    "Mezclar todo y hornear 30 minutos.",
  );
  await page.getByRole("button", { name: es["recipeForm.next"] }).click();

  // Step 3 and sending.
  await page.getByLabel(es["recipeForm.ownRecipe"]).check();
  await expect(page.getByLabel(es["recipeForm.sharedBy"])).toBeDisabled();
  await page.getByLabel(es["recipeForm.sharerStory"]).fill(seed.longText);
  await page.getByLabel(es["recipeForm.memory"]).fill(seed.longText);
  await page.getByRole("button", { name: es["recipeForm.send"] }).click();
  await expect(
    page.getByRole("status").filter({ hasText: es["recipeForm.readOnly.in_review"] }),
  ).toBeVisible();
  await expect(page.getByLabel(es["recipeForm.memory"])).toBeDisabled();

  await page.goto(`/plataforma/recetas?q=${encodeURIComponent(TITLE)}`);
  const row = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: TITLE }) });
  await expect(row.getByText(es["recipeStatus.in_review"], { exact: true })).toBeVisible();
  expect((await stored(id)).slug).toMatch(/^e2e-receta-del-stepper-nuevo-leon/);
});

// Production bug: reopening the editor within the app showed the copy of the recipe cached by the first visit, and
// the next autosave wrote its stale fields over what had been saved since. A draft like one unpublished from an old
// recipe: no ingredients_text (shown from its lines) and \r\n in its instructions.
test("al volver a abrir una receta desde Mis recetas el editor muestra y conserva lo último guardado", async ({
  page,
}) => {
  const author = await pb
    .collection("users")
    .getFirstListItem(pb.filter("email = {:e}", { e: "admin@sobremesa.local" }));
  const title = "e2e Pan de plátano";
  const { id } = await pb.collection("recipes").create({
    slug: "e2e-pan-de-platano",
    title,
    status: "draft",
    author: author.id,
    servings: 4,
    wizard_step: 1,
    terms: [await termId("region:nuevo_leon")],
    ingredients_text: "",
    ingredient_lines: [{ quantity: 3, unit: "pieza", text: "3 plátanos" }],
    instructions: "Machacar los plátanos.\r\nHornear 40 minutos.",
  });
  const party = await termId("occasion:party");
  const ingredients = "#### Masa\n3 plátanos maduros\n2 tazas de harina de trigo";
  const instructions = "1. Machacar los plátanos.\n2. Hornear **40 minutos**.";

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/plataforma/recetas/${id}/editar`);
  await signIn(page);
  await expect(page).toHaveURL(`/plataforma/recetas/${id}/editar`);
  await page.getByRole("checkbox", { name: "Fiesta" }).check();
  await page.getByRole("button", { name: es["recipeForm.next"] }).click();
  await expect(openStep(page)).toContainText(es["recipeForm.step2.title"]);
  await page.getByLabel(es["recipeForm.ingredients"]).fill(ingredients);
  await page.getByLabel(es["recipeForm.instructions"]).fill(instructions);
  await expect(page.getByText(es["recipeForm.saved"])).toBeVisible();
  const kept = async () => {
    const r = await stored(id);
    return [r.ingredients_text, r.instructions, r.terms.includes(party)];
  };
  await expect.poll(kept).toEqual([ingredients, instructions, true]);

  // Out to a new recipe (the header's book icon), back to the list and into the same recipe again, without reloading.
  await page.getByRole("banner").getByRole("link", { name: es["nav.write"] }).click();
  await expect(page).toHaveURL("/plataforma/recetas/new");
  await page.getByRole("banner").getByRole("button", { name: es["account.menu"] }).click();
  await page
    .getByRole("dialog", { name: es["account.menu"] })
    .getByRole("link", { name: es["account.recipes"] })
    .click();
  await expect(page).toHaveURL("/plataforma/recetas");
  await page.getByLabel(es["myRecipes.search"]).fill(title);
  // The search reaches the URL after a debounce; clicking before it lets that replace() undo the navigation.
  await expect(page).toHaveURL(/\/plataforma\/recetas\?q=/);
  await page
    .getByRole("group", { name: es["myRecipes.actions"].replace("{title}", title) })
    .getByRole("link", { name: es["myRecipes.edit"] })
    .click();
  await expect(page).toHaveURL(`/plataforma/recetas/${id}/editar`);
  await expect(openStep(page)).toContainText(es["recipeForm.step2.title"]);
  await expect(page.getByLabel(es["recipeForm.ingredients"])).toHaveValue(ingredients);

  // Another field's save leaves what was written before as it was.
  await page.getByRole("button", { name: es["recipeForm.step1.title"] }).click();
  await expect(page.getByRole("checkbox", { name: "Fiesta" })).toBeChecked();
  await page.getByLabel(es["recipeForm.summary"]).fill("Un pan húmedo para las fiestas.");
  await expect.poll(async () => (await stored(id)).summary).toBe("Un pan húmedo para las fiestas.");
  expect(await kept()).toEqual([ingredients, instructions, true]);
});

// PRD-15: a draft opens on its saved step, under "Editar Receta" and its title; the preview of the ingredients shows
// their "####" titles as headings and only hides the textarea, which keeps what was written.
test("editar un borrador lo reanuda en su paso y la vista previa de ingredientes muestra sus títulos", async ({
  page,
}) => {
  const author = await pb
    .collection("users")
    .getFirstListItem(pb.filter("email = {:e}", { e: "admin@sobremesa.local" }));
  const title = "e2e Salsa de molcajete";
  const ingredients = "#### Salsa\n4 jitomates\n2 chiles serranos";
  const { id } = await pb.collection("recipes").create({
    slug: "e2e-salsa-de-molcajete",
    title,
    status: "draft",
    author: author.id,
    servings: 4,
    wizard_step: 2,
    terms: [await termId("region:nuevo_leon")],
    ingredients_text: ingredients,
  });

  await page.goto(`/plataforma/recetas/${id}/editar`);
  await signIn(page);
  await expect(page).toHaveURL(`/plataforma/recetas/${id}/editar`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(es["recipeForm.editTitle"]);
  await expect(page.getByText(title, { exact: true })).toBeVisible();
  await expect(openStep(page)).toContainText(es["recipeForm.step2.title"]);

  const textarea = page.getByLabel(es["recipeForm.ingredients"], { exact: true });
  await expect(textarea).toHaveValue(ingredients);
  await openStep(page).getByRole("button", { name: es["recipeForm.preview"] }).first().click();
  const preview = page.getByRole("region", {
    name: es["recipeForm.previewOf"].replace("{label}", es["recipeForm.ingredients"]),
  });
  await expect(preview.getByRole("heading", { name: "Salsa" })).toBeVisible();
  await expect(preview).toContainText("4 jitomates");
  await expect(preview).not.toContainText("####");
  await expect(textarea).toBeHidden();
  await expect(textarea).toHaveValue(ingredients);
});
