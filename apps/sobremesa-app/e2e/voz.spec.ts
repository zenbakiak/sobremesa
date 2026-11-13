import { expect, test } from "@playwright/test";
import es from "../messages/es.json" with { type: "json" };
import { seed } from "./seed";

// The page's <audio> is spied on: each play() records its MP3 in `window.__played` (muted ones apart: the iOS unlock)
// and never ends by itself, so the ▶ that started it stays on "Detener".
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const played: string[] = [];
    Object.assign(window, { __played: played });
    HTMLMediaElement.prototype.play = function () {
      if (!this.muted) played.push(this.src);
      return Promise.resolve();
    };
    HTMLMediaElement.prototype.pause = () => undefined;
  });
});

const played = (page: import("@playwright/test").Page) =>
  page.evaluate(() => (window as unknown as { __played: string[] }).__played);

/** The URL of a seeded section's MP3 (PocketBase adds a suffix to the file name: "step1_ab12cd.mp3"). */
const mp3 = (key: string) => new RegExp(`/api/files/[^/]+/[^/]+/${key.replace(/\W/g, "")}_\\w+\\.mp3$`);

test("▶ en un paso reproduce su MP3 y pasa a Detener; un paso sin audio no tiene ▶", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(`/recetas/${seed.full.slug}`);
  const steps = page.getByRole("region", { name: es["recipe.instructions"] });
  await expect(steps.getByRole("heading", { level: 3, name: seed.speech.missing })).toBeVisible();
  await expect(steps.getByRole("button", { name: `Escuchar ${seed.speech.missing}` })).toHaveCount(0);
  await expect(steps.getByRole("button", { name: "Escuchar Paso 2" })).toHaveCount(0);

  await steps.getByRole("button", { name: "Escuchar Paso 1" }).click();
  await expect(steps.getByRole("button", { name: es["voz.stop"] })).toHaveAttribute("aria-pressed", "true");
  const urls = await played(page);
  expect(urls).toHaveLength(1);
  expect(urls[0]).toMatch(mp3("step:1"));
  expect(errors.filter((e) => /hydrat/i.test(e))).toEqual([]); // the server draws the same ▶
});

test("«Avísame…» en un paso con tiempo reproduce el MP3 de su aviso al terminar", async ({ page }) => {
  await page.clock.install();
  await page.goto(`/recetas/${seed.full.slug}`);
  const steps = page.getByRole("region", { name: es["recipe.instructions"] });
  const box = steps.getByRole("checkbox", { name: /^Avísame cuando termines este paso \(30\smin\)$/ });
  await expect(steps.getByRole("checkbox")).toHaveCount(1); // only the step with a time and its notice
  await box.click();
  await expect(box).toBeChecked();
  await expect(steps.getByRole("timer")).toHaveText("30:00");
  expect(await played(page)).toEqual([]);

  await page.clock.runFor("30:01");
  await expect(box).not.toBeChecked();
  const urls = await played(page);
  expect(urls).toHaveLength(1);
  expect(urls[0]).toMatch(mp3("notice:2"));
});
