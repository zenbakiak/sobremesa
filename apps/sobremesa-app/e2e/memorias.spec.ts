import { fileURLToPath } from "node:url";
import { expect, type Page, test } from "@playwright/test";
import es from "../messages/es.json" with { type: "json" };
import { adminPb, seed } from "./seed";

// A memory written in /plataforma/memorias (PRD-07 §6) by the admin account of `make setup`. Its slug comes from
// the title ("e2e-…"), so clean() in seed.ts deletes it, and its media with it.
const TITLE = "e2e Memoria del formulario";
const photo = fileURLToPath(new URL("../public/talavera-mesa.png", import.meta.url));

async function signIn(page: Page) {
  await page.getByLabel(es["auth.email"]).fill("admin@sobremesa.local");
  await page.getByLabel(es["auth.password"], { exact: true }).fill("sobremesa123");
  await page.getByRole("button", { name: es["auth.submitSignIn"] }).click();
}

test("un autor escribe una memoria sobre una receta, con un archivo, y la envía a revisión", async ({
  page,
}) => {
  await page.goto("/entrar?next=%2Fplataforma%2Fmemorias");
  await signIn(page);
  await expect(page).toHaveURL("/plataforma/memorias");
  await page.getByRole("link", { name: es["myMemories.add"] }).first().click();
  await expect(page).toHaveURL("/plataforma/memorias/new");
  await expect(page.getByText(es["memoryForm.mediaAfterTitle"])).toBeVisible();

  // The memory exists once it has a title, and the URL becomes its /editar without reloading.
  await page.getByLabel(es["memoryForm.title"]).fill(TITLE);
  await expect(page).toHaveURL(/\/plataforma\/memorias\/\w+\/editar$/);
  const id = page.url().split("/").at(-2)!;
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(es["memoryForm.editTitle"]);

  await page.getByLabel(es["memoryForm.kind"]).selectOption("poem");
  await page.getByLabel(es["memoryForm.recipe"]).fill("e2e Receta completa");
  await page
    .getByRole("list", { name: es["memoryForm.recipeResults"] })
    .getByRole("button", { name: seed.full.title })
    .click();
  await expect(page.getByRole("button", { name: es["memoryForm.recipeRemove"] })).toBeVisible();
  await page.getByLabel(es["memoryForm.body"]).fill("Versos que mi abuela decía mientras amasaba.");

  // A link the server refuses stays unsaved with its reason; the rest of the changes are saved anyway.
  const embeds = page.getByLabel(es["memoryForm.embeds"]);
  await embeds.fill("https://evil.example.com/x");
  await page.getByLabel(es["memoryForm.summary"]).fill("Lo que decía al amasar.");
  await expect(page.getByText(/^Sin guardar: enlace no compatible/i)).toBeVisible();
  await expect
    .poll(async () => (await (await adminPb()).collection("notes").getOne(id)).summary)
    .toBe("Lo que decía al amasar.");
  await embeds.fill("");

  await page.getByLabel(es["memoryForm.mediaAdd"]).setInputFiles(photo);
  const fileTitle = page.getByLabel(es["memoryForm.mediaTitle"].replace("{n}", "1"));
  await fileTitle.fill("La mesa de talavera");
  await fileTitle.blur();

  await expect
    .poll(async () => {
      const pb = await adminPb();
      const note = await pb.collection("notes").getOne(id);
      const media = await pb.collection("media").getFullList({ filter: pb.filter("note = {:id}", { id }) });
      return [note.kind, !!note.recipe, note.body !== "", media.map((m) => m.title)];
    })
    .toEqual(["poem", true, true, ["La mesa de talavera"]]);

  await page.getByRole("button", { name: es["recipeForm.send"] }).click();
  await expect(
    page.getByRole("status").filter({ hasText: es["recipeForm.readOnly.in_review"] }),
  ).toBeVisible();
  await expect(page.getByLabel(es["memoryForm.body"])).toBeDisabled();
  await expect(page.getByText(es["recipeForm.photoPick"], { exact: true })).toHaveCSS("opacity", "0.5");

  await page.goto(`/plataforma/memorias?q=${encodeURIComponent(TITLE)}`);
  const row = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: TITLE }) });
  await expect(row.getByText(es["recipeStatus.in_review"], { exact: true })).toBeVisible();
  await expect(row.getByRole("link", { name: es["myRecipes.view"] })).toHaveAttribute(
    "href",
    `/plataforma/memorias/${id}/editar`,
  );
});
