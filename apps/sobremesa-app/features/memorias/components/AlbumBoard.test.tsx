import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MemoriesPage, MemoryItem } from "@sobremesa/shared";
import es from "@/messages/es.json";
import { pb } from "@/lib/pb";
import { server } from "@/lib/test/msw";
import { signInAs } from "@/lib/test/session";
import { memoryItem } from "@/components/memory/test-items";
import { AlbumBoard, type AlbumBoardProps } from "./AlbumBoard";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

// Realtime is PocketBase's EventSource: the test keeps the callback and calls it as a published memory would.
const live = vi.hoisted(() => ({ subs: [] as unknown[], fire: () => {} }));
vi.mock("@/lib/live", () => ({
  useLive: (subs: unknown[], onChange: () => void) => {
    live.subs = subs;
    live.fire = onChange;
  },
}));

// The board's width: the queries of COLUMN_QUERIES that match.
let wide: string[] = [];
// IntersectionObserver as the browser would call it when the end of the board comes near.
let observers: { callback: IntersectionObserverCallback; on: boolean }[] = [];

class FakeObserver {
  entry: { callback: IntersectionObserverCallback; on: boolean };
  constructor(callback: IntersectionObserverCallback) {
    this.entry = { callback, on: true };
    observers.push(this.entry);
  }
  observe() {}
  disconnect() {
    this.entry.on = false;
  }
}

const nearTheEnd = () =>
  act(() =>
    observers
      .filter((o) => o.on)
      .forEach((o) =>
        o.callback(
          [{ isIntersecting: true } as IntersectionObserverEntry],
          {} as unknown as IntersectionObserver,
        ),
      ),
  );

const item = (n: number, over: Partial<MemoryItem> = {}) =>
  memoryItem({ id: `n${n}`, slug: `m${n}`, title: `Recuerdo ${n}`, ...over });

const first = [item(1), item(2), item(3)];
const second = [item(4), item(5)];
// As the server renders the first page: without the visitor, so without liked or saved.
const rendered = first.map((m) => ({ ...m, liked: undefined, saved: undefined }));

let requests: { before: string | null; kind: string | null; recipe: string | null; visitor: string | null }[];
let pages: Record<string, MemoriesPage>;
let gate: Promise<void> | null;
// Holds the browser's read of the first page, as a slow network would.
let firstGate: Promise<void> | null;
// What the cards would ask one by one: ♥ (stats) and Guardar (bookmarks).
let cardReads: string[];

beforeEach(() => {
  wide = ["(min-width: 64rem)", "(min-width: 48rem)"];
  window.matchMedia = ((q: string) => ({
    matches: wide.includes(q),
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  observers = [];
  vi.stubGlobal("IntersectionObserver", FakeObserver);
  requests = [];
  cardReads = [];
  gate = null;
  firstGate = null;
  pages = {
    "": { items: first.map((m) => ({ ...m, liked: m.id === "n2", saved: m.id === "n3" })), next: "c1" },
    c1: { items: second, next: null },
  };
  window.history.replaceState(null, "", "/recetas/caldo-de-verduras/memorias");
  server.use(
    http.get("*/api/sobremesa/memories", async ({ request }) => {
      const url = new URL(request.url);
      const before = url.searchParams.get("before");
      requests.push({
        before,
        kind: url.searchParams.get("kind"),
        recipe: url.searchParams.get("recipe"),
        visitor: request.headers.get("X-Visitor"),
      });
      await (before ? gate : firstGate);
      return HttpResponse.json(pages[before ?? ""]);
    }),
    http.post("*/api/sobremesa/track", () => new HttpResponse(null, { status: 204 })),
    http.get("*/api/sobremesa/stats", ({ request }) => {
      cardReads.push("stats");
      const target = new URL(request.url).searchParams.get("targets")!;
      return HttpResponse.json({ [target]: { impressions: 0, views: 0, likes: 0, liked: false } });
    }),
    http.get("*/api/collections/bookmarks/records", () => {
      cardReads.push("bookmarks");
      return HttpResponse.json({ page: 1, perPage: 1, totalItems: 0, totalPages: 0, items: [] });
    }),
  );
});
afterEach(() => {
  pb().authStore.clear();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

const recipe = { id: "receta1xxxxxxxx", slug: "caldo-de-verduras" };

function renderBoard(props: Partial<AlbumBoardProps> = {}) {
  render(
    // As app/providers.tsx: data a minute old is not read again on its own.
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 60_000 } } })}
    >
      <AlbumBoard recipe={recipe} initial={{ items: rendered, next: "c1" }} {...props} />
    </QueryClientProvider>,
  );
}

const column = (i: number) =>
  [...document.querySelectorAll(`[data-column="${i}"] [data-memory]`)].map((el) =>
    el.getAttribute("data-memory"),
  );
const cards = () =>
  [...document.querySelectorAll("[data-memory]")].map((el) => el.getAttribute("data-memory"));
const status = () => screen.getByRole("status");
const viewerHeading = () => screen.getByRole("dialog").querySelector("h3")!.textContent;

describe("AlbumBoard", () => {
  it("deals the cards in order into 3 columns on desktop", () => {
    renderBoard();
    expect([column(0), column(1), column(2)]).toEqual([["n1"], ["n2"], ["n3"]]);
  });

  it("uses 2 columns on tablets and 1 on phones", () => {
    wide = ["(min-width: 48rem)"];
    renderBoard();
    expect([column(0), column(1), column(2)]).toEqual([["n1", "n3"], ["n2"], []]);
  });

  it("uses 1 column on phones", () => {
    wide = [];
    renderBoard();
    expect(column(0)).toEqual(["n1", "n2", "n3"]);
    expect(document.querySelector('[data-column="1"]')).toBeNull();
  });

  it("reads the first page again with the visitor's id, so the cards know their ♥", async () => {
    renderBoard({ kind: "quote" });
    // Only this board asks for quotes (the boards of the tests before may still be answering).
    const mine = () => requests.filter((r) => r.kind === "quote");
    await waitFor(() => expect(mine()).toHaveLength(1));
    expect(mine()[0]).toMatchObject({ before: null, recipe: "caldo-de-verduras" });
    expect(mine()[0].visitor).toMatch(/^[\w-]{16,64}$/);
    const second = document.querySelector('[data-memory="n2"]') as HTMLElement;
    await waitFor(() =>
      expect(within(second).getByRole("button", { name: es["stats.like"] })).toHaveAttribute(
        "aria-pressed",
        "true",
      ),
    );
  });

  it("asks for the next page when the end comes near, saying it is looking", async () => {
    let open = () => {};
    gate = new Promise((resolve) => (open = resolve));
    renderBoard();
    await waitFor(() => expect(requests).toHaveLength(1));
    nearTheEnd();
    await waitFor(() => expect(status()).toHaveTextContent(es["album.loading"]));
    expect(requests.some((r) => r.before === "c1")).toBe(true);
    open();
    await waitFor(() => expect(cards()).toEqual(["n1", "n4", "n2", "n5", "n3"]));
    expect(status()).toHaveTextContent("");
    // The last page: nothing more to load.
    expect(screen.queryByRole("button", { name: es["album.loadMore"] })).not.toBeInTheDocument();
  });

  it("loads the next page from the button too", async () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    renderBoard();
    await userEvent.click(await screen.findByRole("button", { name: es["album.loadMore"] }));
    await waitFor(() => expect(cards()).toHaveLength(5));
    expect(requests.some((r) => r.before === "c1")).toBe(true);
  });

  it("says when the next page fails, and the button tries again", async () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    server.use(
      http.get("*/api/sobremesa/memories", ({ request }) =>
        new URL(request.url).searchParams.get("before")
          ? HttpResponse.json({ message: "falla" }, { status: 500 })
          : HttpResponse.json(pages[""]),
      ),
    );
    renderBoard();
    await userEvent.click(await screen.findByRole("button", { name: es["album.loadMore"] }));
    await waitFor(() => expect(status()).toHaveTextContent(es["album.loadError"]));
    expect(screen.getByRole("button", { name: es["album.loadMore"] })).toBeInTheDocument();
  });

  it("shows an empty album with the button to paste the first memory", () => {
    pages[""] = { items: [], next: null };
    renderBoard({ initial: { items: [], next: null } });
    expect(screen.getByText(es["album.empty"])).toBeInTheDocument();
    expect(screen.getByRole("link", { name: es["album.paste"] })).toHaveAttribute(
      "href",
      "/plataforma/recetas/caldo-de-verduras/memorias/new",
    );
    expect(screen.queryByRole("button", { name: es["album.loadMore"] })).not.toBeInTheDocument();
  });

  it("says so when a kind has no memories", () => {
    pages[""] = { items: [], next: null };
    renderBoard({ initial: { items: [], next: null }, kind: "audio" });
    expect(screen.getByText(es["album.emptyKind"])).toBeInTheDocument();
  });

  it("in every album, says where each memory comes from and offers no button on an empty board", () => {
    pages[""] = { items: [], next: null };
    renderBoard({ recipe: undefined, initial: { items: [], next: null } });
    expect(screen.getByText(es["album.emptyAll"])).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: es["album.paste"] })).not.toBeInTheDocument();
  });

  it("links every card to its album in /memorias, and listens to every note", () => {
    renderBoard({ recipe: undefined });
    expect(screen.getAllByRole("link", { name: "Del álbum de Caldo de verduras" })).toHaveLength(3);
    expect(live.subs).toEqual([{ collection: "notes" }]);
  });

  it("loads with one read of the list: no card asks for its ♥ or Guardar", async () => {
    signInAs({ id: "u1", name: "Ana" });
    renderBoard({ kind: "poem" }); // a kind of its own, to count only this board's reads
    const card = (id: string) => document.querySelector(`[data-memory="${id}"]`) as HTMLElement;
    await waitFor(() =>
      expect(within(card("n2")).getByRole("button", { name: es["stats.like"] })).toHaveAttribute(
        "aria-pressed",
        "true",
      ),
    );
    await waitFor(() =>
      expect(within(card("n3")).getByRole("button", { name: es["album.save"] })).toHaveAttribute(
        "aria-pressed",
        "true",
      ),
    );
    await act(() => new Promise((r) => setTimeout(r, 50))); // anything a card would still ask
    expect(requests.filter((r) => r.kind === "poem")).toHaveLength(1);
    expect(cardReads).toEqual([]);
  });

  it("asks for the next page only after the first one is read again, so no card asks either", async () => {
    signInAs({ id: "u1", name: "Ana" });
    let release = () => {};
    firstGate = new Promise((resolve) => (release = resolve));
    renderBoard({ kind: "video" }); // a kind of its own, to count only this board's reads
    const mine = () => requests.filter((r) => r.kind === "video");
    await waitFor(() => expect(mine()).toHaveLength(1));
    nearTheEnd(); // the end of the board is in view while the first page is still being read
    expect(screen.queryByRole("button", { name: es["album.loadMore"] })).not.toBeInTheDocument();
    await act(async () => release());
    await waitFor(() =>
      expect(screen.getByRole("button", { name: es["album.loadMore"] })).toBeInTheDocument(),
    );
    nearTheEnd();
    await waitFor(() => expect(cards()).toHaveLength(5));
    expect(mine().map((r) => r.before)).toEqual([null, "c1"]);
    const card = (id: string) => document.querySelector(`[data-memory="${id}"]`) as HTMLElement;
    expect(within(card("n2")).getByRole("button", { name: es["stats.like"] })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(within(card("n3")).getByRole("button", { name: es["album.save"] })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await act(() => new Promise((r) => setTimeout(r, 50))); // anything a card would still ask
    expect(cardReads).toEqual([]);
  });

  it("keeps Anterior en el tiempo off at the last card until the first page is read again", async () => {
    let release = () => {};
    firstGate = new Promise((resolve) => (release = resolve));
    renderBoard();
    await userEvent.click(screen.getAllByRole("button", { name: /^Abrir/ })[2]);
    const older = screen.getByRole("button", { name: es["album.older"] });
    expect(older).toBeDisabled();
    await act(async () => release());
    await waitFor(() => expect(older).toBeEnabled());
  });

  it("doesn't cancel a refetch of the list to load the next page", async () => {
    renderBoard({ kind: "audio" });
    const mine = () => requests.filter((r) => r.kind === "audio");
    await waitFor(() => expect(mine()).toHaveLength(1));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: es["album.loadMore"] })).toBeInTheDocument(),
    );
    // A memory is published: the list is read again, slowly, and meanwhile the end comes near.
    let release = () => {};
    firstGate = new Promise((resolve) => (release = resolve));
    pages[""] = { ...pages[""], items: [item(0, { liked: false }), ...pages[""].items] };
    await act(async () => {
      live.fire(); // not awaited: the read it starts is held
    });
    await waitFor(() => expect(mine()).toHaveLength(2));
    nearTheEnd();
    await act(async () => release());
    await waitFor(() => expect(column(0)[0]).toBe("n0"));
  });

  it("lets each card ask for itself when the list can't be read again", async () => {
    server.use(http.get("*/api/sobremesa/memories", () => HttpResponse.json({}, { status: 500 })));
    renderBoard();
    await waitFor(() => expect(cardReads.filter((r) => r === "stats")).toHaveLength(3));
  });

  it("shows a memory once even if two pages bring it", async () => {
    pages.c1 = { items: [item(3), item(4)], next: null };
    renderBoard();
    await waitFor(() => expect(requests).not.toHaveLength(0));
    nearTheEnd();
    await waitFor(() => expect(cards()).toContain("n4"));
    expect(cards().sort()).toEqual(["n1", "n2", "n3", "n4"]);
  });

  it("opens a card in the viewer, and past the last loaded one asks for the next page", async () => {
    renderBoard();
    expect(live.subs).toEqual([{ collection: "notes", filter: 'recipe = "receta1xxxxxxxx"' }]);
    await userEvent.click(screen.getAllByRole("button", { name: /^Abrir/ })[2]);
    expect(viewerHeading()).toBe("Recuerdo 3");
    const older = screen.getByRole("button", { name: es["album.older"] });
    await userEvent.click(older);
    await waitFor(() => expect(viewerHeading()).toBe("Recuerdo 4"));
    expect(requests.some((r) => r.before === "c1")).toBe(true);
    await userEvent.click(older);
    expect(viewerHeading()).toBe("Recuerdo 5");
    expect(older).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: es["album.newer"] }));
    expect(viewerHeading()).toBe("Recuerdo 4");
  });

  it("puts a memory published meanwhile on top", async () => {
    renderBoard();
    await waitFor(() => expect(requests).toHaveLength(1));
    pages[""] = { items: [item(0, { title: "Recién aprobado" }), ...first], next: "c1" };
    await act(async () => live.fire());
    await waitFor(() => expect(column(0)[0]).toBe("n0"));
    expect(cards()).toEqual(["n0", "n3", "n1", "n2"]);
  });
});
