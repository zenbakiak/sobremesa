import { expect, test } from "@playwright/test";
import type PocketBase from "pocketbase";
import es from "../messages/es.json" with { type: "json" };
import { adminPb } from "./seed";

// /plataforma/administracion/recetas (PRD-25): two drafts of the admin, found by the search, archived together from
// the batch bar, and one opened in the drawer. Their slugs start with "e2e", so clean() deletes them if the run is cut.
const recipes = [
  { slug: "e2e-admin-receta-1", title: "e2e Admin receta uno" },
  { slug: "e2e-admin-receta-2", title: "e2e Admin receta dos" },
];

let admin: PocketBase;

async function cleanUp() {
  for (const { slug } of recipes) {
    const old = await admin
      .collection("recipes")
      .getFullList({ filter: admin.filter("slug = {:slug}", { slug }) });
    await Promise.all(old.map((r) => admin.collection("recipes").delete(r.id)));
  }
}

test.beforeAll(async () => {
  admin = await adminPb();
  await cleanUp();
  const author = await admin
    .collection("users")
    .getFirstListItem(admin.filter("email = {:e}", { e: "admin@sobremesa.local" }));
  for (const r of recipes)
    await admin.collection("recipes").create({ ...r, status: "draft", author: author.id });
});

test.afterAll(async () => {
  await cleanUp();
});

test("busca, archiva por lotes y abre una receta en el panel", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/entrar?next=%2Fplataforma%2Fconfiguracion");
  await page.getByLabel(es["auth.email"]).fill("admin@sobremesa.local");
  await page.getByLabel(es["auth.password"], { exact: true }).fill("sobremesa123");
  await page.getByRole("button", { name: es["auth.submitSignIn"] }).click();
  await page.getByRole("link", { name: new RegExp(es["admin.recipes.title"]) }).click();
  await expect(page).toHaveURL("/plataforma/administracion/recetas");

  await page.getByLabel(es["admin.recipes.search"]).fill("e2e Admin receta");
  await expect(page).toHaveURL(/q=e2e\+Admin\+receta/);
  const table = page.getByRole("table", { name: es["admin.recipes.title"] });
  await expect(table.getByRole("row")).toHaveCount(3);

  await page.getByRole("checkbox", { name: es["admin.selectPage"] }).click();
  const bar = page.getByRole("region", { name: es["admin.batch.label"] });
  await bar.getByLabel(es["admin.batch.value"]).selectOption("archived");
  await bar.getByRole("button", { name: es["admin.batch.apply"] }).click();
  await page.getByRole("button", { name: es["admin.batch.confirm"] }).click();
  await expect(page.getByRole("status").filter({ hasText: "2 cambiaron." })).toBeVisible();
  await expect(table.getByText(es["recipeStatus.archived"])).toHaveCount(2);

  const opener = table.getByRole("button", { name: `Abrir ${recipes[0].title}` });
  await opener.click();
  const drawer = page.getByRole("dialog");
  await expect(drawer.getByRole("heading", { name: recipes[0].title })).toBeVisible();
  await expect(drawer.locator(":focus")).toHaveCount(1); // the focus goes into the panel
  await expect(drawer.getByLabel(es["recipeForm.title"]).first()).toHaveValue(recipes[0].title);

  // On a phone the table scrolls sideways instead of squeezing.
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(opener).toBeFocused(); // and back to what opened it
  await page.setViewportSize({ width: 402, height: 860 });
  const scroller = table.locator("..");
  expect(await scroller.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
});
