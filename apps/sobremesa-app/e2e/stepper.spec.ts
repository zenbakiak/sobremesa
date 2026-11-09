import { fileURLToPath } from "node:url";
import { expect, type Page, test } from "@playwright/test";
import es from "../messages/es.json" with { type: "json" };
import { adminPb, seed } from "./seed";

// A recipe written with the stepper (PRD-07 §3) by the admin account of `make setup`. It has no slug until it is
// sent ("e2e …" title: clean() in seed.ts deletes it either way).
const TITLE = "e2e Receta del stepper";
const cover = fileURLToPath(new URL("../public/inicio-hero.webp", import.meta.url));

async function signIn(page: Page) {
  await page.getByLabel(es["auth.email"]).fill("admin@sobremesa.local");
  await page.getByLabel(es["auth.password"], { exact: true }).fill("sobremesa123");
  await page.getByRole("button", { name: es["auth.submitSignIn"] }).click();
}

/** What the server has stored of the recipe, read as superuser. */
async function stored(id: string) {
  const pb = await adminPb();
  return pb.collection("recipes").getOne(id);
}

const openStep = (page: Page) => page.locator('li[aria-current="step"]');

test("un autor escribe una receta paso a paso, recarga a la mitad, sigue donde iba y la envía a revisión", async ({
  page,
}) => {
  await page.goto("/plataforma/recetas/new");
  await expect(page).toHaveURL(/\/entrar\?next=/);
  await signIn(page);
  await expect(page).toHaveURL("/plataforma/recetas/new");
  await expect(page.getByRole("note")).toContainText(es["recipeForm.tipsTitle"]);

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
