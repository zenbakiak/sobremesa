import { expect, test } from "@playwright/test";

// The spoon of app/icon.svg, app/favicon.ico and app/apple-icon.png: linked from every page, and /favicon.ico answers
// too, since browsers and bots ask for it without reading the <link>.
test("la página enlaza sus íconos y todos responden con una imagen", async ({ page, request }) => {
  await page.goto("/");
  const hrefs = await page
    .locator('link[rel="icon"], link[rel="apple-touch-icon"]')
    .evaluateAll((links) => links.map((l) => l.getAttribute("href") ?? ""));
  expect(hrefs.some((href) => href.startsWith("/icon"))).toBe(true);
  for (const href of [...hrefs, "/favicon.ico"]) {
    const res = await request.get(href);
    expect(res.status(), href).toBe(200);
    expect(res.headers()["content-type"], href).toMatch(/^image\//);
  }
});
