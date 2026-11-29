import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Note, Role } from "@sobremesa/shared";
import { pb } from "@/lib/pb";
import { server } from "@/lib/test/msw";
import { signInAs } from "@/lib/test/session";
import es from "@/messages/es.json";
import { PasteEditor } from "./PasteEditor";

// jsdom has no EventSource for PocketBase realtime.
vi.mock("@/lib/live", () => ({ useLive: () => {} }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const recipe = { id: "r1", slug: "caldo", title: "Caldo de verduras" };
const note = (extra: Partial<Note> = {}) =>
  ({
    collectionId: "cn",
    id: "n1",
    recipe: "r1",
    author: "u1",
    status: "draft",
    kind: "quote",
    title: "",
    body: "El caldo no se apura.",
    attribution: "",
    signature: "",
    embeds: [],
    review_note: "",
    updated: "u0",
    ...extra,
  }) as Note;

/** The editor of note n1 for a person with `role`, with the server holding `stored` (or answering 404). */
function renderEditor(stored: Note | null, role: Role = "reader") {
  signInAs({ id: "u1", name: "Ana", role });
  server.use(
    http.get("*/api/collections/notes/records/n1", () =>
      stored
        ? HttpResponse.json(stored)
        : HttpResponse.json({ status: 404, message: "Not found.", data: {} }, { status: 404 }),
    ),
    http.get("*/api/collections/media/records", () =>
      HttpResponse.json({ page: 1, perPage: 500, totalItems: 0, totalPages: 1, items: [] }),
    ),
  );
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PasteEditor recipe={recipe} noteId="n1" />
    </QueryClientProvider>,
  );
}

const form = () => screen.findByRole("button", { name: es["pegarRecuerdo.submit"] });

afterEach(() => act(() => pb().authStore.clear()));

describe("PasteEditor", () => {
  it("opens the author's draft in the form, filled", async () => {
    renderEditor(note());
    await form();
    expect(screen.getByLabelText(es["pegarRecuerdo.body.quote"])).toHaveValue("El caldo no se apura.");
    expect(screen.queryByText(es["pegarRecuerdo.reviewNote"])).not.toBeInTheDocument();
  });

  it("shows the editor's observations above a returned draft", async () => {
    renderEditor(note({ review_note: "Di quién la decía." }));
    await form();
    expect(screen.getByText(es["pegarRecuerdo.reviewNote"])).toBeInTheDocument();
    expect(screen.getByText("Di quién la decía.")).toBeInTheDocument();
  });

  it("someone else's note is not found for a reader", async () => {
    renderEditor(note({ author: "u2" }));
    expect(await screen.findByText(es["pegarRecuerdo.notFound"])).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: es["pegarRecuerdo.submit"] })).not.toBeInTheDocument();
  });

  it("an editor opens someone else's draft", async () => {
    renderEditor(note({ author: "u2" }), "editor");
    await form();
  });

  it("a note of another recipe's album is not found, even for an editor", async () => {
    renderEditor(note({ recipe: "r2" }), "editor");
    expect(await screen.findByText(es["pegarRecuerdo.notFound"])).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: es["pegarRecuerdo.submit"] })).not.toBeInTheDocument();
  });

  it("a note that is no longer a draft isn't edited: it says so and points to Mis memorias", async () => {
    renderEditor(note({ status: "in_review" }));
    expect(await screen.findByText(es["pegarRecuerdo.notDraft"])).toBeInTheDocument();
    expect(screen.getByRole("link", { name: es["pegarRecuerdo.myMemories"] })).toHaveAttribute(
      "href",
      "/plataforma/memorias",
    );
    expect(screen.queryByRole("button", { name: es["pegarRecuerdo.submit"] })).not.toBeInTheDocument();
  });

  it("a note the server doesn't show is not found", async () => {
    renderEditor(null);
    expect(await screen.findByText(es["pegarRecuerdo.notFound"])).toBeInTheDocument();
  });
});
