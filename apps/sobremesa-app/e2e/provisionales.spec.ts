import { expect, test } from "@playwright/test";
import es from "../messages/es.json" with { type: "json" };

// Sections the header and footer already link to, with a placeholder page until their PRD lands. The FAQ and the
// contact have theirs since PRD-16 (preguntas.spec.ts).
const sections = [
  { place: "banner", link: es["nav.about"], path: "/nuestra-historia", title: es["nav.ourStory"] },
] as const;

for (const s of sections) {
  test(`el enlace «${s.link}» lleva a una página provisional sin indexar`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await page.getByRole(s.place).getByRole("link", { name: s.link, exact: true }).click();
    await expect(page).toHaveURL(s.path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(s.title);
    await expect(page).toHaveTitle(`${s.title} · ${es["site.name"]}`);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, follow");
    await page.getByRole("main").getByRole("link", { name: es["comingSoon.explore"] }).click();
    await expect(page).toHaveURL("/recetas");
  });
}

for (const width of [402, 1440, 1920]) {
  test(`a ${width} px las páginas provisionales no desbordan a lo ancho`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const s of sections) {
      await page.goto(s.path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
  });
}
