import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Media, Note } from "@sobremesa/shared";
import { Toaster } from "@/components/ui/sonner";
import { pb } from "@/lib/pb";
import { server } from "@/lib/test/msw";
import { signInAs } from "@/lib/test/session";
import es from "@/messages/es.json";
import { termOptions } from "../../editor/values";
import { MemoryForm } from "./MemoryForm";

// jsdom has no EventSource for PocketBase realtime.
vi.mock("@/lib/live", () => ({ useLive: () => {} }));

const options = termOptions({ taxonomies: [], terms: [] });
const notes = "*/api/collections/notes/records";
const media = "*/api/collections/media/records";

const note = (extra: Partial<Note> = {}) =>
  ({
    collectionId: "cn",
    collectionName: "notes",
    id: "n1",
    slug: "la-abuela-chela",
    status: "draft",
    title: "La abuela Chela",
    kind: "memory",
    recipe: "",
    summary: "",
    body: "Cada domingo hacía cabrito.",
    cover: "",
    embeds: [],
    terms: [],
    updated: "2026-11-07 10:00:00.000Z",
    ...extra,
  }) as Note;

const file = (id: string, title: string, sort: number) =>
  ({ collectionId: "cm", collectionName: "media", id, note: "n1", file: `${id}.mp3`, title, sort }) as Media;

const list = (items: unknown[]) =>
  HttpResponse.json({ page: 1, perPage: 1000, totalItems: items.length, totalPages: 1, items });

function renderForm(n: Note | null) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryForm note={n} options={options} authorId="u1" />
      <Toaster />
    </QueryClientProvider>,
  );
}

const field = (label: string) => screen.getByLabelText(label);

beforeEach(() => signInAs({ id: "u1", name: "Ana", role: "author" }));
afterEach(() => {
  act(() => pb().authStore.clear());
  window.history.replaceState(null, "", "/");
});

describe("MemoryForm", () => {
  it("creates the memory only once it has a title, and moves the URL to its /editar", async () => {
    const created = vi.fn();
    server.use(
      http.post(notes, async ({ request }) => {
        created(await request.json());
        return HttpResponse.json(note({ id: "nuevo", summary: "Un domingo" }));
      }),
      http.get(media, () => list([])),
    );
    renderForm(null);
    expect(screen.getByText(es["memoryForm.mediaAfterTitle"])).toBeInTheDocument();
    await userEvent.type(field(es["memoryForm.summary"]), "Un domingo");
    await act(() => new Promise((r) => setTimeout(r, 1300)));
    expect(created).not.toHaveBeenCalled();

    await userEvent.type(field(es["memoryForm.title"]), "La abuela Chela");
    await waitFor(() => expect(created).toHaveBeenCalledTimes(1), { timeout: 3000 });
    // With the kind the form starts with, which the server doesn't have yet.
    expect(created.mock.calls[0][0]).toEqual({
      title: "La abuela Chela",
      summary: "Un domingo",
      kind: "memory",
      author: "u1",
      status: "draft",
    });
    expect(window.location.pathname).toBe("/plataforma/memorias/nuevo/editar");
    expect(await screen.findByText(es["memoryForm.mediaEmpty"])).toBeInTheDocument();
  });

  it("saves a change by itself, only that field, and confirms with a toast", async () => {
    const bodies: unknown[] = [];
    server.use(
      http.patch(`${notes}/n1`, async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json(note({ kind: "poem", updated: "2026-11-07 10:01:00.000Z" }));
      }),
      http.get(media, () => list([])),
    );
    renderForm(note());
    await userEvent.selectOptions(field(es["memoryForm.kind"]), "poem");
    await waitFor(() => expect(bodies).toEqual([{ kind: "poem" }]), { timeout: 3000 });
    expect(await screen.findByText(es["recipeForm.saved"])).toBeInTheDocument();
  });

  it("does not send a memory without body, and puts the server's 400 on its field", async () => {
    const sent = vi.fn();
    server.use(
      http.patch(`${notes}/n1`, async ({ request }) => {
        sent(await request.json());
        return HttpResponse.json(
          {
            status: 400,
            message: "Faltan datos para enviar a revisión.",
            data: {
              title: {
                code: "validation_required",
                message: "Este dato es obligatorio para enviar a revisión.",
              },
            },
          },
          { status: 400 },
        );
      }),
      http.get(media, () => list([])),
    );
    renderForm(note({ body: "" }));
    await userEvent.click(screen.getByRole("button", { name: es["recipeForm.send"] }));
    expect(await screen.findByText(es["form.required"])).toBeInTheDocument();
    expect(field(es["memoryForm.body"])).toHaveFocus();
    expect(sent).not.toHaveBeenCalled();

    await userEvent.type(field(es["memoryForm.body"]), "Versos de la abuela.");
    await userEvent.click(screen.getByRole("button", { name: es["recipeForm.send"] }));
    await waitFor(() => expect(sent).toHaveBeenLastCalledWith({ status: "in_review" }), { timeout: 3000 });
    expect(await screen.findByText("Este dato es obligatorio para enviar a revisión.")).toBeInTheDocument();
    expect(field(es["memoryForm.title"])).toHaveAccessibleDescription(
      "Este dato es obligatorio para enviar a revisión.",
    );
    expect(screen.getByText(es["recipeForm.sendError"])).toBeInTheDocument();
  });

  it("shows a memory in review read-only, with the move that makes it editable again", async () => {
    server.use(http.get(media, () => list([file("m1", "La abuela", 0)])));
    renderForm(note({ status: "in_review" }));
    expect(screen.getByRole("status")).toHaveTextContent(es["recipeForm.readOnly.in_review"]);
    expect(screen.getByRole("button", { name: es["myRecipes.withdraw"] })).toBeEnabled();
    expect(field(es["memoryForm.title"])).toBeDisabled();
    expect(await screen.findByLabelText(es["memoryForm.mediaTitle"].replace("{n}", "1"))).toBeDisabled();
    expect(screen.queryByRole("button", { name: es["recipeForm.send"] })).not.toBeInTheDocument();
  });

  it("lists the files in their order, saves a title and moves a file down", async () => {
    let asked: URLSearchParams | undefined;
    const updates: [string, unknown][] = [];
    server.use(
      http.get(media, ({ request }) => {
        asked = new URL(request.url).searchParams;
        return list([file("m1", "La abuela", 0), file("m2", "", 0), file("m3", "El rancho", 1)]);
      }),
      http.patch(`${media}/:id`, async ({ request, params }) => {
        updates.push([String(params.id), await request.json()]);
        return HttpResponse.json(file(String(params.id), "", 0));
      }),
    );
    renderForm(note());
    const group = screen.getByRole("group", { name: es["memoryForm.media"] });
    const items = await within(group).findAllByRole("listitem");
    expect(
      items.map((li) => within(li).getByRole("textbox")).map((i) => (i as HTMLInputElement).value),
    ).toEqual(["La abuela", "", "El rancho"]);
    expect(asked?.get("sort")).toBe("sort,created");
    expect(asked?.get("filter")).toBe('note = "n1"');

    const second = field(es["memoryForm.mediaTitle"].replace("{n}", "2"));
    await userEvent.type(second, "La cocina");
    await userEvent.tab();
    await waitFor(() => expect(updates).toEqual([["m2", { title: "La cocina" }]]));

    updates.length = 0;
    await userEvent.click(screen.getByRole("button", { name: "Mover «La abuela» hacia abajo" }));
    await waitFor(() =>
      // New order m2, m1, m3: m2 already has 0.
      expect(updates.sort()).toEqual([
        ["m1", { sort: 1 }],
        ["m3", { sort: 2 }],
      ]),
    );
  });
});
