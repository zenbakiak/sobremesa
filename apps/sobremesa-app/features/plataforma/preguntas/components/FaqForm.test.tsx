import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse } from "msw";
import type { RecordSubscription } from "pocketbase";
import type { Faq, FaqCategory } from "@sobremesa/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pb } from "@/lib/pb";
import es from "@/messages/es.json";
import { FaqForm } from "./FaqForm";

// jsdom has no EventSource for PocketBase realtime: it is faked. Nor ResizeObserver, which Radix's Switch uses.
const live = vi.hoisted(() => ({ fire: undefined as unknown as (e: RecordSubscription) => void }));
vi.mock("@/lib/live", () => ({
  useLive: (...[, onChange]: [unknown, (e: RecordSubscription) => void]) => (live.fire = onChange),
}));
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
const { track } = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock("@/lib/analytics", () => ({ track }));

const categories = [
  { id: "c1", name: "Sobre el proyecto" },
  { id: "c2", name: "Recetas y memorias" },
] as FaqCategory[];
const faq: Faq = {
  id: "f1",
  collectionId: "faq",
  collectionName: "faqs",
  question: "¿Qué es Sobremesa?",
  answer: "Un recetario.",
  category: "c1",
  order: 2,
  active: true,
  author: "u1",
  created: "2026-11-28 10:00:00.000Z",
  updated: "2026-11-28 10:00:00.000Z",
};

/** Answers the SDK's next request with `status`/`json` and keeps what it sent. */
function respond(status: number, json: object) {
  const sent: { body?: Record<string, unknown>; method?: string } = {};
  pb().beforeSend = (url, options) => {
    Object.assign(sent, { body: options.body as Record<string, unknown>, method: options.method });
    return { url, options: { ...options, fetch: async () => HttpResponse.json(json, { status }) } };
  };
  return sent;
}

function renderForm(props: Partial<Parameters<typeof FaqForm>[0]>) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <FaqForm categories={categories} {...props} />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  pb().beforeSend = undefined;
  push.mockReset();
  track.mockClear();
});

describe("FaqForm", () => {
  it("asks for the question and the answer before sending anything", async () => {
    const sent = respond(200, faq);
    renderForm({ category: "c1", nextOrder: 0 });
    await userEvent.click(screen.getByRole("button", { name: es["faqAdmin.create"] }));
    expect(await screen.findByText(es["faqAdmin.questionRequired"])).toBeInTheDocument();
    expect(screen.getByText(es["faqAdmin.answerRequired"])).toBeInTheDocument();
    expect(sent.method).toBeUndefined();
  });

  it("creates a question in the chosen category, active and after the last order, without author", async () => {
    const sent = respond(200, faq);
    renderForm({ category: "c1", nextOrder: 3 });
    await userEvent.selectOptions(screen.getByLabelText(es["faqAdmin.category"]), "c2");
    await userEvent.type(screen.getByLabelText(es["faqAdmin.question"]), "¿Cuesta algo?");
    await userEvent.type(screen.getByLabelText(es["faqAdmin.answer"]), "No, es **gratis**.");
    await userEvent.click(screen.getByRole("button", { name: es["faqAdmin.create"] }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/plataforma/preguntas"));
    expect(sent).toEqual({
      method: "POST",
      body: {
        category: "c2",
        question: "¿Cuesta algo?",
        answer: "No, es **gratis**.",
        order: 3,
        active: true,
      },
    });
    expect(track.mock.calls).toEqual([["faq_saved", { action: "created", active: true }]]);
  });

  it("saves an edited question, now hidden, and goes back to the list", async () => {
    respond(200, { ...faq, active: false });
    renderForm({ faq });
    await userEvent.click(screen.getByLabelText(es["faqAdmin.active"]));
    await userEvent.click(screen.getByRole("button", { name: es["form.save"] }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/plataforma/preguntas"));
    expect(track.mock.calls).toEqual([["faq_saved", { action: "updated", active: false }]]);
  });

  it("previews the answer's Markdown", async () => {
    renderForm({ faq });
    await userEvent.click(screen.getByRole("button", { name: es["recipeForm.preview"] }));
    expect(screen.getByText("Un recetario.")).toBeVisible();
  });

  it("edits a question and shows the server's error on its field", async () => {
    const sent = respond(400, { status: 400, message: "x", data: { question: { message: "Muy larga." } } });
    renderForm({ faq });
    await userEvent.click(screen.getByLabelText(es["faqAdmin.active"]));
    await userEvent.click(screen.getByRole("button", { name: es["form.save"] }));
    expect(await screen.findByText("Muy larga.")).toBeInTheDocument();
    expect(track).not.toHaveBeenCalled();
    expect(sent).toEqual({
      method: "PATCH",
      body: { category: "c1", question: faq.question, answer: faq.answer, order: 2, active: false },
    });
    expect(push).not.toHaveBeenCalled();
  });

  it("takes a newer version when it has no changes, and offers to reload when it has", async () => {
    renderForm({ faq });
    const question = screen.getByLabelText(es["faqAdmin.question"]);
    act(() =>
      live.fire({
        action: "update",
        record: { ...faq, question: "¿Nueva?", updated: "2026-11-29 10:00:00.000Z" },
      }),
    );
    await waitFor(() => expect(question).toHaveValue("¿Nueva?"));

    await userEvent.type(question, " mía");
    act(() =>
      live.fire({
        action: "update",
        record: { ...faq, question: "¿Otra?", updated: "2026-11-30 10:00:00.000Z" },
      }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(es["faqAdmin.stale"]);
    expect(question).toHaveValue("¿Nueva? mía");
  });

  it("asks for a category first when there is none", () => {
    renderForm({ categories: [] });
    expect(screen.getByText(es["faqAdmin.noCategories"])).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: es["faqAdmin.create"] })).not.toBeInTheDocument();
  });
});
