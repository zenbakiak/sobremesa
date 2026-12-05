import { expect, type Page, test } from "@playwright/test";
import type PocketBase from "pocketbase";
import es from "../messages/es.json" with { type: "json" };
import { adminPb } from "./seed";

// Mails (PRD-20): asking for a new password says the same whether the account exists or not; the mailed link changes
// the password; an admin picks the mail layout and its preview follows; anyone else neither sees nor uses the page.
// Without SMTP (development) the server writes each mail, with its text, to PocketBase's logs instead of sending it
// (server/mail.go): that is where the reset link comes from here.
const reader = {
  email: "e2e-correos@sobremesa.local",
  password: "sobremesa123",
  name: "e2e Correos",
};
const NEW_PASSWORD = "otra-clave-e2e";

let admin: PocketBase;
let readerId: string;
let template: { id: string; template: string } | undefined;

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
  const settings = await admin.collection("mail_settings").getFullList();
  template = settings[0] && { id: settings[0].id, template: settings[0].template };
});

test.afterAll(async () => {
  await admin.collection("users").delete(readerId);
  if (template) await admin.collection("mail_settings").update(template.id, { template: template.template });
});

async function signIn(page: Page, next: string, email: string, password: string) {
  await page.goto(`/entrar?next=${encodeURIComponent(next)}`);
  await page.getByLabel(es["auth.email"]).fill(email);
  await page.getByLabel(es["auth.password"], { exact: true }).fill(password);
  await page.getByRole("button", { name: es["auth.submitSignIn"] }).click();
  await expect(page).toHaveURL(next);
}

/** The token of the newest reset mail to `email` in the server's logs (they are written every few seconds). */
async function resetToken(email: string, since: string) {
  let token = "";
  await expect
    .poll(
      async () => {
        const logs = await admin.logs.getList(1, 50, {
          filter: admin.filter('message = "mail not sent (no SMTP configured)" && created >= {:since}', {
            since,
          }),
          sort: "-created",
        });
        for (const log of logs.items) {
          const data = JSON.stringify(log.data);
          const found = data.includes(email) && /restablecer\?token=([\w.-]+)/.exec(data);
          if (found) return (token = found[1]);
        }
        return "";
      },
      { timeout: 20_000, message: "el correo de restablecer no aparece en los logs: ¿hay SMTP configurado?" },
    )
    .not.toBe("");
  return token;
}

test("pedir una contraseña nueva muestra el mismo aviso exista o no la cuenta", async ({ page }) => {
  await page.goto("/entrar");
  await page.getByRole("link", { name: es["auth.forgot"] }).click();
  await expect(page).toHaveURL("/recuperar");
  // The account that exists is the admin's: PocketBase mails one reset link per account every 2 minutes, and the
  // next flow needs the reader's.
  for (const email of ["e2e-nadie@sobremesa.local", "admin@sobremesa.local"]) {
    await page.getByLabel(es["auth.email"]).fill(email);
    await page.getByRole("button", { name: es["recover.submit"] }).click();
    await expect(page.getByRole("status")).toHaveText(es["recover.sent"]);
    await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  }
});

test("con el enlace del correo se cambia la contraseña y se entra con la nueva", async ({ page }) => {
  const since = new Date(Date.now() - 1000).toISOString().replace("T", " ");
  await page.goto("/recuperar");
  await page.getByLabel(es["auth.email"]).fill(reader.email);
  await page.getByRole("button", { name: es["recover.submit"] }).click();
  await expect(page.getByRole("status")).toHaveText(es["recover.sent"]);

  await page.goto(`/restablecer?token=${await resetToken(reader.email, since)}`);
  await page.getByLabel(es["settings.newPassword"], { exact: true }).fill(NEW_PASSWORD);
  await page.getByLabel(es["settings.passwordConfirm"]).fill(NEW_PASSWORD);
  await page.getByRole("button", { name: es["reset.submit"] }).click();
  await expect(page).toHaveURL("/entrar?restablecida=1");
  await expect(page.getByRole("status")).toHaveText(es["auth.passwordReset"]);

  await signIn(page, "/plataforma/memorias", reader.email, NEW_PASSWORD);
  await expect(page.getByRole("button", { name: es["account.menu"] })).toBeVisible();
});

test("una persona sin rol de admin no ve «Configuración» en su menú y /plataforma/correos la rechaza", async ({
  page,
}) => {
  await admin
    .collection("users")
    .update(readerId, { password: reader.password, passwordConfirm: reader.password });
  await signIn(page, "/plataforma/memorias", reader.email, reader.password);
  await page.getByRole("button", { name: es["account.menu"] }).click();
  const menu = page.getByRole("dialog", { name: es["account.menu"] });
  await expect(menu.getByRole("link", { name: es["account.saved"] })).toBeVisible();
  await expect(menu.getByRole("link", { name: es["account.configuration"] })).toHaveCount(0);

  await page.goto("/plataforma/correos");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(es["heroSlides.notAuthorized"]);
  await expect(page.getByLabel(es["mailAdmin.template"])).toHaveCount(0);
});

test("una admin cambia la plantilla de los correos desde Configuración y la vista previa cambia", async ({
  page,
}) => {
  await signIn(page, "/plataforma/memorias", "admin@sobremesa.local", "sobremesa123");
  await page.getByRole("button", { name: es["account.menu"] }).click();
  await page.getByRole("link", { name: es["account.configuration"] }).click();
  await page
    .getByRole("navigation", { name: es["config.sections"] })
    .getByRole("link", { name: new RegExp(es["mailAdmin.title"]) })
    .click();
  await expect(page).toHaveURL("/plataforma/correos");

  const select = page.getByLabel(es["mailAdmin.template"]);
  const preview = page.getByTitle(/^Vista previa/);
  await expect(preview).toHaveAttribute("srcdoc", /<html/i);
  const before = await preview.getAttribute("srcdoc");
  const other = (await select.inputValue()) === "carta" ? "mosaico" : "carta";
  await select.selectOption(other);
  await expect(preview).not.toHaveAttribute("srcdoc", before ?? "");
  await expect(preview).toHaveAttribute("srcdoc", /<html/i);

  await page.getByRole("button", { name: es["mailAdmin.save"] }).click();
  await expect(page.getByRole("status")).toHaveText(
    es["mailAdmin.saved"].replace(
      "{template}",
      (es as Record<string, string>)[`mailAdmin.template.${other}`],
    ),
  );
  expect((await admin.collection("mail_settings").getFullList())[0].template).toBe(other);
});
