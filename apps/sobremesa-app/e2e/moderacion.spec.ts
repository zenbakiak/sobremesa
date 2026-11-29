import { expect, type Page, test } from "@playwright/test";
import es from "../messages/es.json" with { type: "json" };
import { seed } from "./seed";

// Moderation (PRD-07 §7) with the admin account of `make setup`, which is also the author of the seeded recipe in
// review (global-setup.ts): it sends it back, corrects it as its author, sends it again and approves it.
const { title, slug } = seed.moderation;
const NOTE = "Falta decir cuánto tiempo se hornea.";

async function signIn(page: Page) {
  await page.getByLabel(es["auth.email"]).fill("admin@sobremesa.local");
  await page.getByLabel(es["auth.password"], { exact: true }).fill("sobremesa123");
  await page.getByRole("button", { name: es["auth.submitSignIn"] }).click();
}

/** From the queue, filtered by the title, to the recipe's review page. */
async function openReview(page: Page) {
  await page.goto(`/plataforma/moderacion?q=${encodeURIComponent(title)}`);
  await page.getByRole("link", { name: es["moderation.reviewOf"].replace("{title}", title) }).click();
  await expect(page).toHaveURL(/\/plataforma\/moderacion\/recetas\/\w+$/);
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
}

test("un editor devuelve una receta con nota; el autor la corrige y la reenvía; el editor la aprueba y se publica", async ({
  page,
}) => {
  await page.goto("/entrar?next=%2Fplataforma%2Fmoderacion");
  await signIn(page);
  await expect(page).toHaveURL("/plataforma/moderacion");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(es["moderation.title"]);

  // The search goes into the URL and finds the recipe.
  await page.getByLabel(es["moderation.search"]).fill(title);
  await expect(page).toHaveURL(
    `/plataforma/moderacion?q=${encodeURIComponent(title).replaceAll("%20", "+")}`,
  );
  await expect(page.getByRole("heading", { name: title })).toBeVisible();

  // Send it back: the note is required.
  await openReview(page);
  // The preview is the public page's content: the sharer's story comes right after the hero.
  await expect(page.getByRole("region", { name: es["story.label"].replace("{title}", title) })).toContainText(
    seed.longText.trim(),
  );
  await expect(page.getByRole("region", { name: es["moderation.private"] })).toContainText(
    seed.longText.trim(),
  );
  await page.getByRole("button", { name: es["moderation.sendBack"] }).click();
  const dialog = page.getByRole("alertdialog");
  await dialog.getByRole("button", { name: es["moderation.sendBackConfirm"] }).click();
  await expect(dialog.getByRole("alert")).toHaveText(es["moderation.noteRequired"]);
  await dialog.getByLabel(es["moderation.note"]).fill(NOTE);
  await dialog.getByRole("button", { name: es["moderation.sendBackConfirm"] }).click();
  await expect(page.getByText(es["moderation.sentBack"].replace("{title}", title))).toBeVisible();
  await expect(page).toHaveURL("/plataforma/moderacion");

  // The author sees the note in Mis recetas, corrects the recipe and sends it again.
  await page.goto(`/plataforma/recetas?q=${encodeURIComponent(title)}`);
  const row = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: title }) });
  await expect(row.getByText(es["recipeStatus.draft"], { exact: true })).toBeVisible();
  await expect(row).toContainText(NOTE);
  await row.getByRole("link", { name: es["myRecipes.edit"] }).click();
  await expect(page).toHaveURL(/\/plataforma\/recetas\/\w+\/editar$/);
  await page.getByRole("button", { name: es["recipeForm.next"] }).click();
  await page.getByLabel(es["recipeForm.instructions"]).fill("Amasar y hornear 30 minutos a 180 °C.");
  await page.getByRole("button", { name: es["recipeForm.next"] }).click();
  await page.getByRole("button", { name: es["recipeForm.send"] }).click();
  await expect(
    page.getByRole("status").filter({ hasText: es["recipeForm.readOnly.in_review"] }),
  ).toBeVisible();

  // The editor approves it and it is on the site.
  await openReview(page);
  await page.getByRole("button", { name: es["moderation.approve"] }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: es["moderation.approveConfirm"] }).click();
  await expect(page.getByText(es["moderation.approved"].replace("{title}", title))).toBeVisible();
  await expect(page).toHaveURL("/plataforma/moderacion");
  await expect(page.getByRole("heading", { name: title })).toHaveCount(0);

  await page.goto(`/recetas/${slug}`);
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await expect(page.getByText("Amasar y hornear 30 minutos a 180 °C.")).toBeVisible();
});

test("la cola tiene una pestaña de memorias", async ({ page }) => {
  await page.goto("/entrar?next=%2Fplataforma%2Fmoderacion");
  await signIn(page);
  const tabs = page.getByRole("navigation", { name: es["moderation.tabs"] });
  await tabs.getByRole("link", { name: new RegExp(es["moderation.tab.notes"]) }).click();
  await expect(page).toHaveURL("/plataforma/moderacion/memorias");
  await expect(tabs.getByRole("link", { name: new RegExp(es["moderation.tab.notes"]) })).toHaveAttribute(
    "aria-current",
    "page",
  );
});
