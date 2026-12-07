import { expect, test } from "@playwright/test";
import type PocketBase from "pocketbase";
import es from "../messages/es.json" with { type: "json" };
import { adminPb } from "./seed";

// /plataforma/administracion/usuarios (PRD-25): a person of its own, found by the search, suspended from the drawer
// (after confirming) and reactivated; and the admin can't suspend themself. Deleted afterwards.
const email = "e2e-admin-persona@sobremesa.local";
const name = "e2e Persona administrada";

let admin: PocketBase;

async function cleanUp() {
  const old = await admin
    .collection("users")
    .getFullList({ filter: admin.filter("email = {:email}", { email }) });
  await Promise.all(old.map((u) => admin.collection("users").delete(u.id)));
}

test.beforeAll(async () => {
  admin = await adminPb();
  await cleanUp();
  await admin
    .collection("users")
    .create({ email, name, password: "sobremesa123", passwordConfirm: "sobremesa123", verified: true });
});

test.afterAll(async () => {
  await cleanUp();
});

test("suspende y reactiva a una persona desde su panel", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/entrar?next=%2Fplataforma%2Fadministracion%2Fusuarios");
  await page.getByLabel(es["auth.email"]).fill("admin@sobremesa.local");
  await page.getByLabel(es["auth.password"], { exact: true }).fill("sobremesa123");
  await page.getByRole("button", { name: es["auth.submitSignIn"] }).click();
  await expect(page).toHaveURL("/plataforma/administracion/usuarios");

  await page.getByLabel(es["admin.users.search"]).fill("e2e-admin-persona");
  const table = page.getByRole("table", { name: es["admin.users.title"] });
  await expect(table.getByRole("row")).toHaveCount(2);

  // Leaving and coming back with the browser keeps the search (Next only hid the page) and closes the drawer.
  await table.getByRole("button", { name: `Abrir ${name}` }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("dialog").getByRole("link", { name: es["admin.user.recipes"] }).click();
  await expect(page).toHaveURL(/\/plataforma\/administracion\/recetas\?autor=/);
  await page.goBack();
  await expect(page).toHaveURL(/usuarios\?q=e2e-admin-persona/);
  await expect(page.getByLabel(es["admin.users.search"])).toHaveValue("e2e-admin-persona");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.waitForTimeout(800); // past the search's debounce
  await expect(page).toHaveURL(/usuarios\?q=e2e-admin-persona/);
  await expect(table.getByRole("row")).toHaveCount(2);
  await page.getByRole("link", { name: es["config.back"] }).click();
  await expect(page).toHaveURL("/plataforma/configuracion");
  await page.goBack();
  await page.waitForTimeout(800);
  await expect(page).toHaveURL(/usuarios\?q=e2e-admin-persona/);
  await expect(page.getByLabel(es["admin.users.search"])).toHaveValue("e2e-admin-persona");
  await expect(table.getByRole("row")).toHaveCount(2);
  await table.getByRole("button", { name: `Abrir ${name}` }).click();
  const drawer = page.getByRole("dialog");
  await drawer.getByRole("button", { name: es["admin.user.suspend"] }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: es["admin.user.suspend"] }).click();
  // The drawer is modal (the table behind it is hidden from the page): its state shows there.
  await expect(drawer.getByText(es["admin.userStatus.suspended"], { exact: true })).toBeVisible();
  const stored = await admin
    .collection("users")
    .getFirstListItem(admin.filter("email = {:email}", { email }));
  expect(stored.suspended).toBe(true);

  await drawer.getByRole("button", { name: es["admin.user.unsuspend"] }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: es["admin.user.unsuspend"] }).click();
  await expect(drawer.getByText(es["admin.userStatus.active"], { exact: true })).toBeVisible();
  await drawer.getByRole("button", { name: es["admin.close"] }).click();
  await expect(drawer).toBeHidden();
  await expect(table.getByText(es["admin.userStatus.active"], { exact: true })).toBeVisible();
});

test("un admin no puede suspenderse a sí mismo", async ({ page }) => {
  await page.goto("/entrar?next=%2Fplataforma%2Fadministracion%2Fusuarios%3Fq%3Dadmin%40sobremesa.local");
  await page.getByLabel(es["auth.email"]).fill("admin@sobremesa.local");
  await page.getByLabel(es["auth.password"], { exact: true }).fill("sobremesa123");
  await page.getByRole("button", { name: es["auth.submitSignIn"] }).click();
  const table = page.getByRole("table", { name: es["admin.users.title"] });
  await table
    .getByRole("button", { name: /^Abrir / })
    .first()
    .click();
  const drawer = page.getByRole("dialog");
  await drawer.getByRole("button", { name: es["admin.user.suspend"] }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: es["admin.user.suspend"] }).click();
  await expect(drawer.getByRole("alert")).toBeVisible();
});
