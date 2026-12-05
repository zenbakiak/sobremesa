import { expect, type Page, test } from "@playwright/test";
import type PocketBase from "pocketbase";
import es from "../messages/es.json" with { type: "json" };
import { adminPb } from "./seed";

// Frequently asked questions (PRD-16). The page also has the questions of the data migration (9f_seed_faqs.go) and
// whatever an admin wrote: these flows only look at their own "e2e" question, seeded here, and at the one the admin
// creates, both deleted after the run (and by seed.ts clean()).
const reader = {
  email: "e2e-lector-preguntas@sobremesa.local",
  password: "sobremesa123",
  name: "e2e Lector Q",
};
const seeded = { question: "¿e2e Se puede cocinar con la abuela?", answer: "Sí, **siempre** que haya café." };
const NEW_QUESTION = "¿e2e Puedo subir una receta en náhuatl?";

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
  const category = await admin.collection("faq_categories").getFirstListItem('slug = "sobre-el-proyecto"');
  await admin.collection("faqs").create({ ...seeded, category: category.id, order: 999, active: true });
});

test.afterAll(async () => {
  await admin.collection("users").delete(readerId);
  const faqs = await admin.collection("faqs").getFullList({ filter: 'question ~ "e2e"', fields: "id" });
  await Promise.all(faqs.map((f) => admin.collection("faqs").delete(f.id)));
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
  test(`a ${viewport.width} px la página muestra la pregunta sembrada y al hacer clic abre su respuesta`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("/preguntas-frecuentes");
    await expect(page).toHaveTitle(`${es["nav.faq"]} · ${es["site.name"]}`);
    const section = page.locator("#sobre-el-proyecto");
    await expect(section.getByRole("heading", { level: 3 })).toHaveText("Sobre el proyecto y el archivo");
    const question = section.getByRole("button", { name: seeded.question });
    await expect(question).toHaveAttribute("aria-expanded", "false");
    await question.click();
    await expect(question).toHaveAttribute("aria-expanded", "true");
    await expect(section.getByText("siempre", { exact: true })).toBeVisible();

    const nav = page.getByRole("navigation", { name: es["faq.nav"] });
    await expect(nav.getByRole("link", { name: "Sobre el proyecto" })).toHaveAttribute(
      "href",
      "#sobre-el-proyecto",
    );
    await expect(nav.getByRole("link").last()).toHaveText(es["faq.contact"]);
    const ld = await page.locator('script[type="application/ld+json"]').textContent();
    expect(JSON.parse(ld!)).toMatchObject({ "@type": "FAQPage" });
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /\/compartir\.png$/);
    await expect(page.locator("body")).toHaveJSProperty("scrollWidth", viewport.width);
  });
}

// The menu sheet closes after the click and Radix gives focus back to «Abrir menú», at the top of the page: that
// must not undo the jump to the section. The menu only exists on phones (from `md` the header shows the links).
const phone = { width: 402, height: 874 };
for (const from of ["/", "/recetas", "/preguntas-frecuentes"]) {
  test(`a 402 px «${es["nav.contact"]}» del menú en ${from} deja el contacto a la vista`, async ({
    page,
  }) => {
    await page.setViewportSize(phone);
    await page.goto(from);
    await page.getByRole("banner").getByRole("button", { name: es["nav.menu"] }).click();
    const menu = page.getByRole("dialog", { name: es["nav.menuTitle"] });
    await menu.getByRole("link", { name: es["nav.contact"] }).click();
    await expect(menu).toBeHidden();
    await expect(page).toHaveURL("/preguntas-frecuentes#contacto");
    await page.waitForTimeout(500); // past the sheet's closing animation, when focus goes back
    await expect(page.locator("#contacto")).toBeInViewport();
    await expect(page.locator("#contacto")).toBeFocused();
  });
}

test("a 402 px los demás enlaces del menú devuelven el foco al botón del menú al cerrarse", async ({
  page,
}) => {
  await page.setViewportSize(phone);
  await page.goto("/");
  const trigger = page.getByRole("banner").getByRole("button", { name: es["nav.menu"] });
  await trigger.click();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page
    .getByRole("dialog", { name: es["nav.menuTitle"] })
    .getByRole("link", { name: es["nav.ourRecipes"], exact: true })
    .click();
  await expect(page).toHaveURL("/recetas");
  await expect(trigger).toBeFocused();
});

test("/contacto termina en el contacto de las preguntas frecuentes, también desde el pie", async ({
  page,
}) => {
  const res = await page.request.get("/contacto", { maxRedirects: 0 });
  expect(res.status()).toBe(308);
  await page.goto("/contacto");
  await expect(page).toHaveURL("/preguntas-frecuentes#contacto");
  const contact = page.locator("#contacto");
  await expect(contact.getByRole("heading", { level: 2 })).toHaveText(es["faq.contactTitle"]);
  // The address comes from MAIL_CONTACT (FaqContact.test.tsx covers it); here, only that the link writes to it.
  const email = contact.locator('a[href^="mailto:"]');
  await expect(email).toHaveAttribute("href", `mailto:${await email.textContent()}`);

  await page.goto("/");
  await page.getByRole("contentinfo").getByRole("link", { name: es["nav.contact"], exact: true }).click();
  await expect(page).toHaveURL("/preguntas-frecuentes#contacto");
});

test("una persona sin rol de moderador no ve «Configuración» en su menú y /plataforma/preguntas la rechaza", async ({
  page,
}) => {
  await signIn(page, "/plataforma/memorias", reader.email, reader.password);
  await page.getByRole("button", { name: es["account.menu"] }).click();
  const menu = page.getByRole("dialog", { name: es["account.menu"] });
  await expect(menu.getByRole("link", { name: es["account.saved"] })).toBeVisible();
  await expect(menu.getByRole("link", { name: es["account.configuration"] })).toHaveCount(0);

  await page.goto("/plataforma/preguntas");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(es["heroSlides.notAuthorized"]);
  await expect(page.getByText(es["faqAdmin.notAuthorizedBody"])).toBeVisible();
  await expect(page.getByRole("link", { name: es["faqAdmin.new"] })).toHaveCount(0);
});

test("una admin crea una pregunta desde Configuración y aparece en la página", async ({ page }) => {
  await signIn(page, "/plataforma/memorias", "admin@sobremesa.local", "sobremesa123");
  await page.getByRole("button", { name: es["account.menu"] }).click();
  await page.getByRole("link", { name: es["account.configuration"] }).click();
  await page
    .getByRole("navigation", { name: es["config.sections"] })
    .getByRole("link", { name: new RegExp(es["faqAdmin.title"]) })
    .click();
  await expect(page).toHaveURL("/plataforma/preguntas");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(es["faqAdmin.title"]);

  await page.getByRole("link", { name: es["faqAdmin.new"] }).click();
  await expect(page).toHaveURL("/plataforma/preguntas/new");
  await page
    .getByLabel(es["faqAdmin.category"], { exact: true })
    .selectOption({ label: "Recetas y memorias" });
  await page.getByLabel(es["faqAdmin.question"]).fill(NEW_QUESTION);
  await page.getByLabel(es["faqAdmin.answer"]).fill("Claro: con su **traducción** si puedes.");
  await page.getByRole("button", { name: es["faqAdmin.create"] }).click();

  await expect(page).toHaveURL("/plataforma/preguntas");
  await expect(page.getByText(es["faqAdmin.saved"])).toBeVisible();
  const created = await admin
    .collection("faqs")
    .getFirstListItem(admin.filter("question = {:q}", { q: NEW_QUESTION }), { expand: "author,category" });
  expect(created).toMatchObject({ active: true });
  expect(created.expand?.author.email).toBe("admin@sobremesa.local");
  expect(created.expand?.category.slug).toBe("recetas-y-memorias");

  await page.goto("/preguntas-frecuentes");
  const section = page.locator("#recetas-y-memorias");
  await section.getByRole("button", { name: NEW_QUESTION }).click();
  await expect(section.getByText("traducción", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: es["faq.nav"] }).getByRole("link", { name: "Recetas y memorias" }),
  ).toBeVisible();
});
