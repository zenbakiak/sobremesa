import { expect, test } from "@playwright/test";
import es from "../messages/es.json" with { type: "json" };

test("a 1440 px la cabecera muestra Memorias y Nosotros", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: es["nav.memories"] })).toBeVisible();
  await expect(header.getByRole("link", { name: es["nav.about"] })).toBeVisible();
  await expect(header.getByRole("link", { name: es["nav.write"] })).toBeVisible();
  await expect(page.getByRole("contentinfo").getByRole("link", { name: es["nav.faq"] })).toBeVisible();
});

test("a 402 px la navegación vive en el menú", async ({ page }) => {
  await page.setViewportSize({ width: 402, height: 874 });
  await page.goto("/");
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: es["nav.memories"] })).toBeHidden();
  await expect(header.getByRole("link", { name: es["nav.about"] })).toBeHidden();
  await expect(header.getByRole("link", { name: es["nav.search"] })).toBeVisible();
  await expect(page.getByRole("contentinfo").getByRole("link", { name: es["nav.faq"] })).toBeVisible();

  await header.getByRole("button", { name: es["nav.menu"] }).click();
  const menu = page.getByRole("dialog", { name: es["nav.menuTitle"] });
  await expect(menu.getByRole("link", { name: es["nav.contact"] })).toBeVisible();
});

test("el enlace para saltar al contenido lleva a main", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: es["layout.skip"] });
  await expect(skip).toBeFocused();
  await skip.press("Enter");
  await expect(page.locator("main")).toBeFocused();
});
