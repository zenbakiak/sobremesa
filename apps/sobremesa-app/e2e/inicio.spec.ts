import { expect, test } from "@playwright/test";
import es from "../messages/es.json" with { type: "json" };

test("la portada carga y tiene título", async ({ page }) => {
  const res = await page.goto("/");
  expect(res?.ok()).toBe(true);
  await expect(page).toHaveTitle(new RegExp(es["site.name"]));
  await expect(page.getByRole("heading", { level: 1, name: es["home.title"] })).toBeVisible();
});
