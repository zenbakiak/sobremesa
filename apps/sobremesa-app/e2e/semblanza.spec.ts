import { expect, type Page, test } from "@playwright/test";
import sharp from "sharp";
import es from "../messages/es.json" with { type: "json" };
import { adminPb, seed } from "./seed";

// The story of who shared a recipe and "¿Esta receta te evocó algún recuerdo?" (PRD-18).

const fill = (text: string, vars: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k]));

const thumbs = (page: Page) => page.getByRole("list", { name: es["story.photos"] }).getByRole("button");

test("la semblanza muestra el texto y 3 fotos, y el visor recorre las 5", async ({ page }) => {
  await page.goto(`/recetas/${seed.story.slug}`);
  const story = page.getByRole("region", { name: fill(es["story.label"], { title: seed.story.title }) });
  await expect(story.getByText(/Carmelita tenía un carácter firme/)).toBeVisible();
  await expect(thumbs(page)).toHaveCount(3);
  await expect(thumbs(page).first().getByRole("img")).toHaveAttribute(
    "alt",
    fill(es["story.family"], { title: seed.story.title }),
  );
  // Under the hero, before the body and the memory band.
  const y = async (l: ReturnType<Page["getByRole"]>) => (await l.boundingBox())!.y;
  const top = await y(story);
  expect(top).toBeGreaterThan(await y(page.getByRole("heading", { level: 1 })));
  expect(top).toBeLessThan(await y(page.getByRole("heading", { name: es["addMemory.question"] })));

  await thumbs(page).nth(1).click();
  const viewer = page.getByRole("dialog");
  await expect(viewer.getByText(fill(es["story.position"], { n: 2, total: 5 }))).toBeVisible();
  for (const n of [3, 4, 5, 1]) {
    await page.keyboard.press("ArrowRight");
    await expect(viewer.getByText(fill(es["story.position"], { n, total: 5 }))).toBeVisible();
  }
  await viewer.getByRole("button", { name: es["story.prev"] }).click();
  await expect(viewer.getByText(fill(es["story.position"], { n: 5, total: 5 }))).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(viewer).toBeHidden();
  await expect(thumbs(page).nth(1)).toBeFocused();
});

test("sin recuerdos no hay enlace al álbum; «Agregar recuerdo» lleva a entrar y al formulario de pegar", async ({
  page,
}) => {
  await page.goto(`/recetas/${seed.story.slug}`);
  await expect(page.getByRole("heading", { name: es["addMemory.question"] })).toBeVisible();
  await expect(page.getByRole("link", { name: es["addMemory.album"] })).toHaveCount(0);
  await page.getByRole("link", { name: es["addMemory.cta"] }).click();
  const form = `/plataforma/recetas/${seed.story.slug}/memorias/new`;
  await expect(page).toHaveURL(`/entrar?next=${encodeURIComponent(form)}`);
  await page.getByLabel(es["auth.email"]).fill("admin@sobremesa.local");
  await page.getByLabel(es["auth.password"], { exact: true }).fill("sobremesa123");
  await page.getByRole("button", { name: es["auth.submitSignIn"] }).click();
  await expect(page).toHaveURL(form);
});

test("con recuerdos publicados, la receta enlaza su álbum y ya no lista los recuerdos", async ({ page }) => {
  await page.goto(`/recetas/${seed.full.slug}`);
  await expect(page.getByRole("link", { name: es["addMemory.album"] })).toHaveAttribute(
    "href",
    `/recetas/${seed.full.slug}/memorias`,
  );
  await expect(page.getByText(seed.fullMemory.title)).toHaveCount(0);
});

test("las 3 fotos de la historia subidas a un borrador se ven en la receta publicada", async ({ page }) => {
  const pb = await adminPb();
  const admin = await pb
    .collection("users")
    .getFirstListItem(pb.filter("email = {:e}", { e: "admin@sobremesa.local" }));
  const slug = `e2e-receta-fotos-historia-${Date.now().toString(36)}`;
  // Opens on step 3; "e2e …" title and slug: clean() in seed.ts deletes it.
  const draft = await pb.collection("recipes").create({
    slug,
    title: "e2e Receta con fotos de la historia",
    status: "draft",
    author: admin.id,
    sharer_story: seed.longText,
    wizard_step: 3,
  });
  const png = async (g: number) => ({
    name: `historia-${g}.png`,
    mimeType: "image/png",
    buffer: await sharp({
      create: { width: 1200, height: 900, channels: 3, background: { r: 120, g, b: 80 } },
    })
      .png()
      .toBuffer(),
  });

  await page.goto(`/entrar?next=${encodeURIComponent(`/plataforma/recetas/${draft.id}/editar`)}`);
  await page.getByLabel(es["auth.email"]).fill("admin@sobremesa.local");
  await page.getByLabel(es["auth.password"], { exact: true }).fill("sobremesa123");
  await page.getByRole("button", { name: es["auth.submitSignIn"] }).click();
  // Enabled once the stored photos are known.
  await expect(page.getByLabel(es["recipeForm.storyPhotos"])).toBeEnabled();
  await page
    .getByLabel(es["recipeForm.storyPhotos"])
    .setInputFiles([await png(60), await png(120), await png(180)]);
  const list = page.getByRole("list", { name: es["recipeForm.storyPhotoList"] });
  await expect(list.getByRole("listitem")).toHaveCount(3, { timeout: 30_000 });
  await expect(page.getByLabel(es["recipeForm.storyPhotos"])).toBeDisabled();
  await page
    .getByLabel(fill(es["recipeForm.storyPhotoDescription"], { n: 1 }))
    .fill("La cocina de la abuela");
  await page.getByLabel(fill(es["recipeForm.storyPhotoDescription"], { n: 2 })).focus(); // leaving the field saves it

  const media = await pb
    .collection("media")
    .getFullList({ filter: pb.filter("recipe = {:id}", { id: draft.id }) });
  expect(media.map((m) => m.file)).toEqual([
    expect.stringMatching(/\.(webp|jpg)$/),
    expect.stringMatching(/\.(webp|jpg)$/),
    expect.stringMatching(/\.(webp|jpg)$/),
  ]);
  await expect
    .poll(
      async () =>
        (await pb.collection("media").getFullList({ filter: `recipe = "${draft.id}"`, sort: "sort" }))[0]
          ?.description,
    )
    .toBe("La cocina de la abuela");

  await pb.collection("recipes").update(draft.id, { status: "published" });
  await page.goto(`/recetas/${slug}`);
  await expect(thumbs(page)).toHaveCount(3);
  await expect(thumbs(page).first().getByRole("img")).toHaveAttribute("alt", "La cocina de la abuela");
});
