import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { PB_URL } from "@/lib/pb";
import { server } from "@/lib/test/msw";
import es from "@/messages/es.json";
import { MailSettingsView } from "./MailSettingsView";

const settings = { id: "ms1", collectionId: "c", collectionName: "mail_settings", template: "cenefa" };

/** The fake server: the settings record, a preview whose HTML names its layout and mail, and the writes it got. */
function fakeServer() {
  const patches: unknown[] = [];
  const tests: unknown[] = [];
  server.use(
    http.get(`${PB_URL}/api/collections/mail_settings/records`, () =>
      HttpResponse.json({ page: 1, perPage: 500, totalItems: 1, totalPages: 1, items: [settings] }),
    ),
    http.patch(`${PB_URL}/api/collections/mail_settings/records/ms1`, async ({ request }) => {
      const body = (await request.json()) as { template: string };
      patches.push(body);
      return HttpResponse.json({ ...settings, ...body });
    }),
    http.get(`${PB_URL}/api/sobremesa/mail/preview/:template/:mail`, ({ params, request }) => {
      expect(new URL(request.url).searchParams.get("format")).toBe("json");
      return HttpResponse.json({
        subject: `Asunto ${params.mail}`,
        html: `<p>${params.template}/${params.mail}</p>`,
        text: "",
      });
    }),
    http.post(`${PB_URL}/api/sobremesa/mail/test`, async ({ request }) => {
      tests.push(await request.json());
      return HttpResponse.json({ sent_to: "admin@sobremesa.local" });
    }),
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MailSettingsView />
    </QueryClientProvider>,
  );
  return { patches, tests };
}

const frame = () => screen.findByTitle(/^Vista previa/);

describe("MailSettingsView", () => {
  it("previews the welcome mail in the active layout, through srcdoc (a src would not carry the token)", async () => {
    fakeServer();
    const iframe = await frame();
    await waitFor(() => expect(iframe).toHaveAttribute("srcdoc", "<p>cenefa/welcome</p>"));
    expect(iframe).not.toHaveAttribute("src");
    expect(iframe).toHaveAttribute("sandbox", "");
    expect(
      screen.getByText(es["mailAdmin.subject"].replace("{subject}", "Asunto welcome")),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(es["mailAdmin.template"])).toHaveValue("cenefa");
    expect(screen.getByRole("button", { name: es["mailAdmin.save"] })).toBeDisabled();
  });

  it("previews another layout as soon as it is picked, and every mail", async () => {
    fakeServer();
    await frame();
    await userEvent.selectOptions(screen.getByLabelText(es["mailAdmin.template"]), "carta");
    await waitFor(async () => expect(await frame()).toHaveAttribute("srcdoc", "<p>carta/welcome</p>"));
    await userEvent.selectOptions(screen.getByLabelText(es["mailAdmin.mail"]), "reset_password");
    await waitFor(async () => expect(await frame()).toHaveAttribute("srcdoc", "<p>carta/reset_password</p>"));
    expect(screen.getAllByRole("option").map((o) => o.getAttribute("value"))).toEqual([
      "cenefa",
      "mosaico",
      "carta",
      "verify",
      "welcome",
      "likes",
      "follow_up",
      "reset_password",
      "delete_account",
    ]);
  });

  it("makes the picked layout the active one", async () => {
    const { patches } = fakeServer();
    await frame();
    await userEvent.selectOptions(screen.getByLabelText(es["mailAdmin.template"]), "mosaico");
    await userEvent.click(screen.getByRole("button", { name: es["mailAdmin.save"] }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      es["mailAdmin.saved"].replace("{template}", es["mailAdmin.template.mosaico"]),
    );
    expect(patches).toEqual([{ template: "mosaico" }]);
    expect(screen.getByRole("button", { name: es["mailAdmin.save"] })).toBeDisabled();
  });

  it("sends the previewed mail as a test to the admin", async () => {
    const { tests } = fakeServer();
    await frame();
    await userEvent.selectOptions(screen.getByLabelText(es["mailAdmin.mail"]), "likes");
    await userEvent.click(screen.getByRole("button", { name: es["mailAdmin.test"] }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      es["mailAdmin.testSent"].replace("{email}", "admin@sobremesa.local"),
    );
    expect(tests).toEqual([{ template: "cenefa", mail: "likes" }]);
  });

  it("says so when the settings can't be read (a non-admin gets no record)", async () => {
    server.use(
      http.get(`${PB_URL}/api/collections/mail_settings/records`, () =>
        HttpResponse.json({ page: 1, perPage: 500, totalItems: 0, totalPages: 0, items: [] }),
      ),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MailSettingsView />
      </QueryClientProvider>,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(es["mailAdmin.loadError"]);
  });
});
