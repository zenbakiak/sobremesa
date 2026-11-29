import { existsSync, mkdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, type Page, test } from "@playwright/test";
import type PocketBase from "pocketbase";
import type { RecordModel } from "pocketbase";
import sharp from "sharp";
import es from "../messages/es.json" with { type: "json" };
import { adminPb, seed } from "./seed";

// Photos made smaller in the browser before they are uploaded (PRD-13): a phone-sized JPEG of more than 2 MB is
// picked in the recipe form, the profile and "Pegar un recuerdo"; each ends with a preview, a stored file of 2 MB or
// less, and no request leaves for another origin (the library's worker is served from /vendor, not its CDN).
const MAX = 2 * 1024 * 1024;
const PB_URL = process.env.NEXT_PUBLIC_PB_URL ?? "http://127.0.0.1:8090";
const fixtures = fileURLToPath(new URL("./fixtures/", import.meta.url));
const bigPhoto = `${fixtures}foto-grande.jpg`;
const reader = { email: "e2e-fotos@sobremesa.local", password: "sobremesa123", name: "e2e Fotos" };

let admin: PocketBase;
let readerId: string;

/** A 3600×2700 JPEG of noise over a gradient (about 4 MB): generated, not versioned. */
async function makeBigPhoto() {
  if (existsSync(bigPhoto)) return;
  mkdirSync(fixtures, { recursive: true });
  const [width, height] = [3600, 2700];
  const pixels = Buffer.alloc(width * height * 3);
  for (let i = 0; i < pixels.length; i++)
    pixels[i] = (Math.random() * 90 + (((i / 3) % width) / width) * 160) | 0;
  await sharp(pixels, { raw: { width, height, channels: 3 } })
    .blur(0.6)
    .jpeg({ quality: 92 })
    .toFile(bigPhoto);
}

/** The http(s) requests of the page whose origin is neither the app's nor PocketBase's, and those for the worker
 *  script of the library (proof that it ran in the worker, from this app). */
function watchRequests(page: Page) {
  const own = [new URL(test.info().project.use.baseURL!).origin, new URL(PB_URL).origin];
  const seen = { foreign: [] as string[], worker: 0 };
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (url.protocol.startsWith("http") && !own.includes(url.origin)) seen.foreign.push(r.url());
    if (url.pathname === "/vendor/browser-image-compression.js") seen.worker++;
  });
  return seen;
}

/** The size in bytes of a stored file, read as superuser. */
async function storedSize(record: RecordModel, name: string) {
  const token = await admin.files.getToken();
  const res = await fetch(admin.files.getURL(record, name, { token }));
  expect(res.ok).toBe(true);
  return (await res.arrayBuffer()).byteLength;
}

async function signIn(page: Page, email: string, password: string) {
  await page.getByLabel(es["auth.email"]).fill(email);
  await page.getByLabel(es["auth.password"], { exact: true }).fill(password);
  await page.getByRole("button", { name: es["auth.submitSignIn"] }).click();
}

test.beforeAll(async () => {
  await makeBigPhoto();
  expect(statSync(bigPhoto).size).toBeGreaterThan(MAX);
  admin = await adminPb();
  const old = await admin
    .collection("users")
    .getFullList({ filter: admin.filter("email = {:e}", { e: reader.email }) });
  await Promise.all(old.map((u) => admin.collection("users").delete(u.id)));
  const user = await admin
    .collection("users")
    .create({ ...reader, passwordConfirm: reader.password, role: "reader", verified: true });
  readerId = user.id;
});

test.afterAll(async () => {
  const notes = await admin
    .collection("notes")
    .getFullList({ filter: admin.filter("author = {:a}", { a: readerId }) });
  await Promise.all(notes.map((n) => admin.collection("notes").delete(n.id)));
  await admin.collection("users").delete(readerId);
});

test("la foto de una receta de más de 2 MB se reduce antes de subirla", async ({ page }) => {
  const requests = watchRequests(page);
  await page.goto("/plataforma/recetas/new");
  await signIn(page, "admin@sobremesa.local", "sobremesa123");
  await expect(page).toHaveURL("/plataforma/recetas/new");
  // "e2e …": clean() in seed.ts deletes it.
  await page.getByLabel(es["recipeForm.title"]).fill("e2e Receta con foto grande");
  await expect(page).toHaveURL(/\/plataforma\/recetas\/\w+\/editar$/);
  const id = page.url().split("/").at(-2)!;
  await page.getByLabel(es["recipeForm.region"]).selectOption({ label: seed.full.termName });
  await page.getByRole("button", { name: es["recipeForm.next"] }).click();

  await page.getByLabel(es["recipeForm.cover"]).setInputFiles(bigPhoto);
  await expect(
    page.getByAltText(es["recipeForm.photoPreview"].replace("{label}", es["recipeForm.cover"])),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(es["recipeForm.photoTooBig"])).toHaveCount(0);
  await expect.poll(async () => (await admin.collection("recipes").getOne(id)).cover).not.toBe("");
  const recipe = await admin.collection("recipes").getOne(id);
  expect(recipe.cover).toMatch(/\.(webp|jpg)$/);
  expect(await storedSize(recipe, recipe.cover)).toBeLessThanOrEqual(MAX);
  expect(requests.foreign).toEqual([]);
  expect(requests.worker).toBeGreaterThan(0);
});

test("la foto de perfil de más de 2 MB se reduce antes de subirla", async ({ page }) => {
  const requests = watchRequests(page);
  await page.goto("/entrar?next=/cuenta/perfil");
  await signIn(page, reader.email, reader.password);
  await expect(page).toHaveURL("/cuenta/perfil");

  await page.getByLabel(es["profile.avatar"]).setInputFiles(bigPhoto);
  await expect(page.getByLabel(es["profile.avatar"])).toBeEnabled({ timeout: 30_000 });
  await page.getByRole("button", { name: es["form.save"] }).click();
  await expect(page.getByRole("status")).toHaveText(es["form.saved"]);
  await expect(page.getByAltText(es["profile.avatarAlt"].replace("{name}", reader.name))).toBeVisible();

  const user = await admin.collection("users").getOne(readerId);
  expect(user.avatar).toMatch(/\.(webp|jpg)$/);
  expect(await storedSize(user, user.avatar)).toBeLessThanOrEqual(MAX);
  expect(requests.foreign).toEqual([]);
  expect(requests.worker).toBeGreaterThan(0);
});

test("una foto de más de 2 MB en un recuerdo se reduce antes de subirla", async ({ page }) => {
  const requests = watchRequests(page);
  const formUrl = `/plataforma/recetas/${seed.full.slug}/memorias/new`;
  await page.goto(`/entrar?next=${encodeURIComponent(formUrl)}`);
  await signIn(page, reader.email, reader.password);
  await expect(page).toHaveURL(formUrl);

  await page.getByRole("button", { name: new RegExp(`^${es["pegarRecuerdo.kind.photo_set"]}`) }).click();
  await page.getByLabel(es["pegarRecuerdo.pickMany"]).setInputFiles(bigPhoto);
  const alt = page.getByLabel(es["pegarRecuerdo.alt"]);
  await expect(alt).toHaveCount(1, { timeout: 30_000 });
  // The thumb is decorative (alt=""), so it is found by its tag.
  await expect(page.getByRole("list", { name: es["pegarRecuerdo.images"] }).locator("img")).toHaveAttribute(
    "src",
    /^blob:/,
  );
  await alt.fill("Una foto de prueba, grande");
  await page.getByRole("button", { name: es["pegarRecuerdo.submit"] }).click();
  await expect(page.getByRole("heading", { name: es["pegarRecuerdo.sentTitle"] })).toBeVisible();

  const note = await admin
    .collection("notes")
    .getFirstListItem(admin.filter("author = {:a} && kind = 'photo_set'", { a: readerId }));
  const [media] = await admin
    .collection("media")
    .getFullList({ filter: admin.filter("note = {:n}", { n: note.id }) });
  expect(media.file).toMatch(/\.(webp|jpg)$/);
  expect(await storedSize(media, media.file)).toBeLessThanOrEqual(MAX);
  expect(requests.foreign).toEqual([]);
  expect(requests.worker).toBeGreaterThan(0);
});
