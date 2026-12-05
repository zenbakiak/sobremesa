import { expect, type Page, test } from "@playwright/test";
import type PocketBase from "pocketbase";
import es from "../messages/es.json" with { type: "json" };
import { adminPb } from "./seed";

// Legal pages (issue #91), seeded by server/migrations/9k_legal_pages.go. The admin's edit is undone after the run:
// the page goes back to the title and text it had.
const pages = [
  { slug: "aviso-de-privacidad", footer: es["footer.privacy"] },
  { slug: "terminos-y-condiciones", footer: es["footer.terms"] },
];
const EDITED = "e2e Cláusula de prueba";

let admin: PocketBase;
let original: { id: string; title: string; body: string };

test.beforeAll(async () => {
  admin = await adminPb();
  const { id, title, body } = await admin
    .collection("legal_pages")
    .getFirstListItem('slug = "terminos-y-condiciones"');
  original = { id, title, body };
});

test.afterAll(async () => {
  await admin.collection("legal_pages").update(original.id, { title: original.title, body: original.body });
});

async function signIn(page: Page, next: string) {
  await page.goto(`/entrar?next=${encodeURIComponent(next)}`);
  await page.getByLabel(es["auth.email"]).fill("admin@sobremesa.local");
  await page.getByLabel(es["auth.password"], { exact: true }).fill("sobremesa123");
  await page.getByRole("button", { name: es["auth.submitSignIn"] }).click();
  await expect(page).toHaveURL(next);
}

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 402, height: 874 },
]) {
  test(`a ${viewport.width} px el pie lleva a las dos páginas legales, con su título y su fecha`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    for (const { slug, footer } of pages) {
      const record = await admin.collection("legal_pages").getFirstListItem(`slug = "${slug}"`);
      await page.goto("/");
      const legal = page.getByRole("contentinfo").getByRole("navigation", { name: es["footer.legal"] });
      await legal.getByRole("link", { name: footer }).click();
      await expect(page).toHaveURL(`/${slug}`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(record.title);
      await expect(page).toHaveTitle(`${record.title} · ${es["site.name"]}`);
      await expect(page.getByText(es["legal.updated"])).toBeVisible();
      await expect(page.locator(`link[rel="canonical"]`)).toHaveAttribute("href", new RegExp(`/${slug}$`));
      await expect(page.locator("body")).toHaveJSProperty("scrollWidth", viewport.width);
    }
  });
}

test("a 390 px una URL larga pegada como texto se parte y no ensancha la página", async ({ page }) => {
  const url = `https://ejemplo.mx/aviso?folio=${"0123456789".repeat(15)}`; // no hyphens: browsers already break there
  await admin.collection("legal_pages").update(original.id, { body: `Consulta ${url} para más detalles.` });
  await page.setViewportSize({ width: 390, height: 844 });
  // `next dev` may serve one stale copy from its memory tier while it checks again (cache.spec.ts): one more load.
  await expect(async () => {
    await page.goto("/terminos-y-condiciones");
    await expect(page.getByText(url, { exact: false })).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
  // The page clips what overflows (overflow-x: clip on html and body), so the text itself must fit.
  const text = page.locator("article p", { hasText: url });
  expect(await text.evaluate((p) => p.scrollWidth <= p.clientWidth)).toBe(true);
  expect(await text.evaluate((p) => p.getBoundingClientRect().right)).toBeLessThanOrEqual(390);
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 390);
});

test("una admin edita los términos desde Configuración y la página muestra el cambio con formato", async ({
  page,
}) => {
  await signIn(page, "/plataforma/memorias");
  await page.getByRole("button", { name: es["account.menu"] }).click();
  await page.getByRole("link", { name: es["account.configuration"] }).click();
  await page
    .getByRole("navigation", { name: es["config.sections"] })
    .getByRole("link", { name: new RegExp(es["legalAdmin.title"]) })
    .click();
  await expect(page).toHaveURL("/plataforma/legales");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(es["legalAdmin.title"]);

  await page.getByRole("link", { name: `Editar «${original.title}»` }).click();
  await expect(page).toHaveURL(`/plataforma/legales/${original.id}/editar`);
  await page.getByLabel(es["legalAdmin.body"]).fill(`## ${EDITED}\n\nUsa el sitio con **cariño**.`);
  await page.getByRole("button", { name: es["recipeForm.preview"] }).click();
  await expect(page.getByRole("heading", { name: EDITED })).toBeVisible();
  await page.getByRole("button", { name: es["form.save"] }).click();

  await expect(page).toHaveURL("/plataforma/legales");
  await expect(page.getByText(es["legalAdmin.saved"])).toBeVisible();

  // `next dev` may serve one stale copy from its memory tier while it checks again (cache.spec.ts): one more load.
  await expect(async () => {
    await page.goto("/terminos-y-condiciones");
    await expect(page.getByRole("heading", { level: 2, name: EDITED })).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
  await expect(page.locator("strong", { hasText: "cariño" })).toBeVisible();
});
