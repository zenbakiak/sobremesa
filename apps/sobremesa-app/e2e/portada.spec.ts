import { fileURLToPath } from "node:url";
import { expect, type Page, test } from "@playwright/test";
import type PocketBase from "pocketbase";
import es from "../messages/es.json" with { type: "json" };
import { adminPb, seed } from "./seed";

// The home's hero slides (PRD-14): the seeded slide (global-setup.ts) shows over its photo; only admins see and use
// /plataforma/portada (moderators too, PRD-24); an admin creates a slide (inactive, so the home of the other flows doesn't change).
const reader = {
  email: "e2e-lector-portada@sobremesa.local",
  password: "sobremesa123",
  name: "e2e Lector P",
};
const photo = fileURLToPath(new URL("../../../docs/diseno/assets/Home/Slide0.jpg", import.meta.url));
const NEW_CONTENT = "### e2e Nueva diapositiva";
// The dropdown's order (HeroPreset, packages/shared).
const PRESETS = [
  "fade",
  "slide-left",
  "slide-right",
  "slide-up",
  "slide-down",
  "zoom",
  "zoom-out",
  "ken-burns",
  "blur",
  "wipe",
  "circle",
  "flip",
  "rise",
];

let admin: PocketBase;
let readerId: string;

test.beforeAll(async () => {
  admin = await adminPb();
  const old = await admin
    .collection("users")
    .getFullList({ filter: admin.filter("email = {:e}", { e: reader.email }) });
  await Promise.all(old.map((u) => admin.collection("users").delete(u.id)));
  readerId = (
    await admin
      .collection("users")
      .create({ ...reader, passwordConfirm: reader.password, role: "reader", verified: true })
  ).id;
});

test.afterAll(async () => {
  await admin.collection("users").delete(readerId);
});

async function signIn(page: Page, next: string, email: string, password: string) {
  await page.goto(`/entrar?next=${encodeURIComponent(next)}`);
  await page.getByLabel(es["auth.email"]).fill(email);
  await page.getByLabel(es["auth.password"], { exact: true }).fill(password);
  await page.getByRole("button", { name: es["auth.submitSignIn"] }).click();
  await expect(page).toHaveURL(next);
}

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 402, height: 874 },
]) {
  test(`a ${viewport.width} px la portada muestra la diapositiva sembrada sobre su foto, que cubre todo el hero`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    const slide = page.locator('[data-slide="current"]');
    await expect(slide.getByRole("blockquote")).toHaveText(seed.heroSlide.quote);
    await expect(slide.locator("[data-firma]")).toHaveText(seed.heroSlide.signature);
    const hero = (await page.locator("section", { has: slide }).boundingBox())!;
    const background = (await slide.locator("img").first().boundingBox())!;
    expect(background).toEqual(hero);
    await expect(page.locator("body")).toHaveJSProperty("scrollWidth", viewport.width);
  });
}

test("una persona sin rol de moderador no ve «Configuración» en su menú y /plataforma/portada la rechaza", async ({
  page,
}) => {
  await signIn(page, "/plataforma/memorias", reader.email, reader.password);
  await page.getByRole("button", { name: es["account.menu"] }).click();
  const menu = page.getByRole("dialog", { name: es["account.menu"] });
  await expect(menu.getByRole("link", { name: es["account.saved"] })).toBeVisible();
  await expect(menu.getByRole("link", { name: es["account.configuration"] })).toHaveCount(0);

  await page.goto("/plataforma/portada");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(es["heroSlides.notAuthorized"]);
  await expect(page.getByRole("link", { name: es["heroSlides.new"] })).toHaveCount(0);
});

test("una admin crea una diapositiva desde Configuración, con la foto reducida y la transición elegida", async ({
  page,
}) => {
  await signIn(page, "/plataforma/memorias", "admin@sobremesa.local", "sobremesa123");
  await page.getByRole("button", { name: es["account.menu"] }).click();
  await page.getByRole("link", { name: es["account.configuration"] }).click();
  await page
    .getByRole("navigation", { name: es["config.sections"] })
    .getByRole("link", { name: new RegExp(es["heroSlides.title"]) })
    .click();
  await expect(page).toHaveURL("/plataforma/portada");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(es["heroSlides.title"]);

  await page.getByRole("link", { name: es["heroSlides.new"] }).click();
  await expect(page).toHaveURL("/plataforma/portada/new");
  await page.getByLabel(es["heroSlides.image"]).setInputFiles(photo);
  await expect(page.getByRole("img", { name: es["heroSlides.imagePreview"] })).toBeVisible();
  await page.getByLabel(es["heroSlides.content"]).fill(NEW_CONTENT);
  await page.getByLabel(es["heroSlides.preset"]).click();
  await expect(page.getByRole("option")).toHaveText(
    PRESETS.map((p) => es[`heroSlides.preset.${p}` as keyof typeof es]),
  );
  await page.getByRole("option", { name: es["heroSlides.preset.ken-burns"] }).click();
  await page.getByLabel(es["heroSlides.duration"]).fill("7000");
  await page.getByLabel(es["heroSlides.active"]).click(); // inactive: the home of the other flows stays as seeded
  await page.getByRole("button", { name: es["heroSlides.create"] }).click();

  await expect(page).toHaveURL("/plataforma/portada");
  await expect(page.getByText(es["heroSlides.saved"])).toBeVisible();
  const created = await admin
    .collection("hero_slides")
    .getFirstListItem(admin.filter("content = {:c}", { c: NEW_CONTENT }), { expand: "author" });
  expect(created).toMatchObject({ preset: "ken-burns", duration: 7000, active: false });
  expect(created.expand?.author.email).toBe("admin@sobremesa.local");
  await expect(page.getByText(es["heroSlides.isInactive"])).toBeVisible();

  // Inactive: the home doesn't show it.
  await page.goto("/");
  await expect(page.getByText("e2e Nueva diapositiva")).toHaveCount(0);
});
