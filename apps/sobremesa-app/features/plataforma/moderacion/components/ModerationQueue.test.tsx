import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RequireRole } from "@/features/plataforma/components/RequireRole";
import { pb } from "@/lib/pb";
import { server } from "@/lib/test/msw";
import { signInAs } from "@/lib/test/session";
import es from "@/messages/es.json";
import type { ReviewKind } from "../params";
import { ModerationQueue } from "./ModerationQueue";
import { NotAuthorized } from "./NotAuthorized";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
// jsdom has no EventSource for PocketBase realtime: keep the callback to play an event by hand.
let liveChange: (() => void) | undefined;
vi.mock("@/lib/live", () => ({
  useLive: (_: unknown, onChange: () => void) => void (liveChange = onChange),
}));

const records = (c: string) => `*/api/collections/${c}/records`;
const item = (id: string, title: string) => ({
  id,
  collectionId: "c1",
  collectionName: "recipes",
  title,
  cover: "",
  updated: "2026-11-07 10:00:00.000Z",
  author: "uana",
  expand: { author: { name: "Ana" } },
});
const page = (items: unknown[], totalPages = 1, totalItems = items.length) =>
  HttpResponse.json({ page: 1, perPage: 25, totalItems, totalPages, items });

/** Answers the queue of `kind` with `items`; the counters (perPage=1) with fixed totals. */
function serve(kind: ReviewKind, items: () => unknown[], totalPages = 1) {
  server.use(
    ...(["recipes", "notes"] as const).map((c) =>
      http.get(records(c), ({ request }) => {
        if (new URL(request.url).searchParams.get("perPage") === "1")
          return page([], 1, c === "recipes" ? 3 : 5);
        return c === kind ? page(items(), totalPages) : page([]);
      }),
    ),
  );
}

function renderQueue(kind: ReviewKind = "recipes", state = { q: "", page: 1 }) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RequireRole allow="moderate" fallback={<NotAuthorized />}>
        <ModerationQueue kind={kind} state={state} />
      </RequireRole>
    </QueryClientProvider>,
  );
}

afterEach(() => act(() => pb().authStore.clear()));

describe("ModerationQueue", () => {
  it("tells an author they are not authorized, without asking for the queue", () => {
    signInAs({ id: "u1", name: "Ana", role: "author" });
    renderQueue();
    expect(screen.getByRole("heading", { name: es["moderation.notAuthorized"] })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: es["moderation.tabs"] })).not.toBeInTheDocument();
  });

  it("shows an editor the queue, with a counter on each tab and a link to review each one", async () => {
    signInAs({ id: "e1", name: "Eva", role: "editor" });
    serve("recipes", () => [item("a", "Cabrito"), item("b", "Machacado")]);
    renderQueue();
    expect(await screen.findByRole("heading", { name: "Cabrito" })).toBeInTheDocument();
    const authors = screen.getAllByRole("link", { name: "Ana" });
    expect(authors).toHaveLength(2);
    expect(authors[0]).toHaveAttribute("href", "/perfil/uana");
    expect(authors[0].parentElement).toHaveTextContent(/^De Ana · /);

    const tabs = screen.getByRole("navigation", { name: es["moderation.tabs"] });
    const recipes = within(tabs).getByRole("link", { name: new RegExp(es["moderation.tab.recipes"]) });
    const notes = within(tabs).getByRole("link", { name: new RegExp(es["moderation.tab.notes"]) });
    expect(recipes).toHaveAttribute("aria-current", "page");
    expect(recipes).toHaveAttribute("href", "/plataforma/moderacion");
    expect(notes).toHaveAttribute("href", "/plataforma/moderacion/memorias");
    expect(await within(recipes).findByText("3")).toBeInTheDocument();
    expect(await within(notes).findByText("5")).toBeInTheDocument();

    expect(screen.getByRole("link", { name: "Revisar «Machacado»" })).toHaveAttribute(
      "href",
      "/plataforma/moderacion/recetas/b",
    );
  });

  it("links the memories to their own review page", async () => {
    signInAs({ id: "e1", name: "Eva", role: "admin" });
    serve("notes", () => [item("n1", "La abuela Chela")]);
    renderQueue("notes");
    expect(await screen.findByRole("link", { name: "Revisar «La abuela Chela»" })).toHaveAttribute(
      "href",
      "/plataforma/moderacion/memorias/n1",
    );
  });

  it("says when nothing waits", async () => {
    signInAs({ id: "e1", name: "Eva", role: "editor" });
    serve("recipes", () => []);
    renderQueue();
    expect(await screen.findByText(es["moderation.empty.recipes"])).toBeInTheDocument();
  });

  it("says nothing matches when a search leaves the queue empty", async () => {
    signInAs({ id: "e1", name: "Eva", role: "editor" });
    serve("recipes", () => []);
    renderQueue("recipes", { q: "zzz", page: 1 });
    expect(await screen.findByText(es["moderation.emptyFiltered"])).toBeInTheDocument();
    expect(screen.queryByText(es["moderation.empty.recipes"])).not.toBeInTheDocument();
  });

  it("refreshes itself when something is sent or moderated (realtime)", async () => {
    signInAs({ id: "e1", name: "Eva", role: "editor" });
    let calls = 0;
    serve("recipes", () =>
      ++calls > 1 ? [item("a", "Cabrito"), item("c", "Nueva")] : [item("a", "Cabrito")],
    );
    renderQueue();
    await screen.findByRole("heading", { name: "Cabrito" });
    expect(screen.queryByRole("heading", { name: "Nueva" })).not.toBeInTheDocument();
    act(() => {
      liveChange?.();
    });
    expect(await screen.findByRole("heading", { name: "Nueva" })).toBeInTheDocument();
  });

  it("pages through the queue keeping the search in the URL", async () => {
    signInAs({ id: "e1", name: "Eva", role: "editor" });
    serve("notes", () => [item("n1", "Una")], 3);
    renderQueue("notes", { q: "ana", page: 2 });
    const nav = await screen.findByRole("navigation", { name: es["moderation.pagination"] });
    expect(nav).toHaveTextContent("Página 2 de 3");
    expect(within(nav).getByRole("link", { name: es["recipes.previous"] })).toHaveAttribute(
      "href",
      "/plataforma/moderacion/memorias?q=ana",
    );
    expect(within(nav).getByRole("link", { name: es["recipes.next"] })).toHaveAttribute(
      "href",
      "/plataforma/moderacion/memorias?q=ana&pagina=3",
    );
  });
});
