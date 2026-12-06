import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse } from "msw";
import type { RecordSubscription } from "pocketbase";
import type { LegalPage } from "@sobremesa/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pb } from "@/lib/pb";
import es from "@/messages/es.json";
import { LegalForm } from "./LegalForm";

// jsdom has no EventSource for PocketBase realtime: it is faked.
const live = vi.hoisted(() => ({ fire: undefined as unknown as (e: RecordSubscription) => void }));
vi.mock("@/lib/live", () => ({
  useLive: (...[, onChange]: [unknown, (e: RecordSubscription) => void]) => (live.fire = onChange),
}));
const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const page: LegalPage = {
  id: "l1",
  collectionId: "sm_legal_pages",
  collectionName: "legal_pages",
  slug: "aviso-de-privacidad",
  title: "Aviso de privacidad",
  body: "Este texto está por publicarse.",
  author: "",
  created: "2026-11-28 10:00:00.000Z",
  updated: "2026-11-28 10:00:00.000Z",
};

/** Answers the SDK's next request with `status`/`json` and keeps what it sent. */
function respond(status: number, json: object) {
  const sent: { body?: Record<string, unknown>; method?: string; url?: string } = {};
  pb().beforeSend = (url, options) => {
    Object.assign(sent, { body: options.body as Record<string, unknown>, method: options.method, url });
    return { url, options: { ...options, fetch: async () => HttpResponse.json(json, { status }) } };
  };
  return sent;
}

function renderForm() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <LegalForm page={page} />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  pb().beforeSend = undefined;
  push.mockReset();
});

describe("LegalForm", () => {
  it("saves the title and the body, never the slug nor the author, and goes back to the list", async () => {
    const sent = respond(200, page);
    renderForm();
    expect(
      screen.getByText(es["legalAdmin.address"].replace("{path}", "/aviso-de-privacidad")),
    ).toBeVisible();
    const title = screen.getByLabelText(es["legalAdmin.pageTitle"]);
    await userEvent.clear(title);
    await userEvent.type(title, "Aviso de privacidad integral");
    const body = screen.getByLabelText(es["legalAdmin.body"]);
    await userEvent.clear(body);
    await userEvent.type(body, "## Datos\n\nNo los **vendemos**.");
    await userEvent.click(screen.getByRole("button", { name: es["form.save"] }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/plataforma/legales"));
    expect(sent.method).toBe("PATCH");
    expect(sent.url).toMatch(/\/api\/collections\/legal_pages\/records\/l1/);
    expect(sent.body).toEqual({
      title: "Aviso de privacidad integral",
      body: "## Datos\n\nNo los **vendemos**.",
    });
  });

  it("asks for a title before sending anything", async () => {
    const sent = respond(200, page);
    renderForm();
    await userEvent.clear(screen.getByLabelText(es["legalAdmin.pageTitle"]));
    await userEvent.click(screen.getByRole("button", { name: es["form.save"] }));
    expect(await screen.findByText(es["legalAdmin.titleRequired"])).toBeInTheDocument();
    expect(sent.method).toBeUndefined();
  });

  it("previews the body's Markdown with its format", async () => {
    renderForm();
    const body = screen.getByLabelText(es["legalAdmin.body"]);
    await userEvent.clear(body);
    await userEvent.type(body, "Texto **importante**");
    await userEvent.click(screen.getByRole("button", { name: es["recipeForm.preview"] }));
    expect(screen.getByText("importante").tagName).toBe("STRONG");
  });

  it("previews a Markdown table as the page shows it", async () => {
    renderForm();
    const body = screen.getByLabelText(es["legalAdmin.body"]);
    await userEvent.clear(body);
    await userEvent.click(body);
    await userEvent.paste("| Dato | Uso |\n|---|---|\n| Correo | Entrar |");
    await userEvent.click(screen.getByRole("button", { name: es["recipeForm.preview"] }));
    expect(screen.getAllByRole("cell").map((td) => td.textContent)).toEqual(["Correo", "Entrar"]);
  });

  it("shows the server's error on its field, and a refusal on the whole form", async () => {
    respond(400, { status: 400, message: "x", data: { title: { message: "Muy largo." } } });
    renderForm();
    await userEvent.click(screen.getByRole("button", { name: es["form.save"] }));
    expect(await screen.findByText("Muy largo.")).toBeInTheDocument();

    respond(403, { status: 403, message: "x", data: {} });
    await userEvent.click(screen.getByRole("button", { name: es["form.save"] }));
    expect(await screen.findByRole("alert")).toHaveTextContent(es["legalAdmin.notAuthorizedBody"]);
    expect(push).not.toHaveBeenCalled();
  });

  it("takes a newer version when it has no changes, and offers to reload when it has", async () => {
    renderForm();
    const title = screen.getByLabelText(es["legalAdmin.pageTitle"]);
    act(() =>
      live.fire({
        action: "update",
        record: { ...page, title: "Nuevo", updated: "2026-11-29 10:00:00.000Z" },
      }),
    );
    await waitFor(() => expect(title).toHaveValue("Nuevo"));

    await userEvent.type(title, " mío");
    act(() =>
      live.fire({
        action: "update",
        record: { ...page, title: "Otro", updated: "2026-11-30 10:00:00.000Z" },
      }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(es["legalAdmin.stale"]);
    expect(title).toHaveValue("Nuevo mío");
  });
});
