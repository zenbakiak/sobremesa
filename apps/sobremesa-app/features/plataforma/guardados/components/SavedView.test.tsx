import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pb } from "@/lib/pb";
import { server } from "@/lib/test/msw";
import { signInAs } from "@/lib/test/session";
import es from "@/messages/es.json";
import type { SavedState } from "../params";
import { SavedView } from "./SavedView";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/lib/live", () => ({ useLive: () => {} }));

const list = (items: unknown[]) =>
  HttpResponse.json({ page: 1, perPage: 25, totalItems: items.length, totalPages: 1, items });

function renderView(state: SavedState) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SavedView state={state} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  signInAs({ id: "u1", name: "Ana", role: "reader" });
  server.use(http.post("*/api/sobremesa/track", () => new HttpResponse(null, { status: 204 })));
});
afterEach(() => act(() => pb().authStore.clear()));

describe("SavedView", () => {
  it("marks the tab and the type in the URL with aria-current, keeping the other", async () => {
    server.use(
      http.get("*/api/sobremesa/likes/mine", () => HttpResponse.json({ items: [], page: 1, totalPages: 0 })),
    );
    renderView({ tab: "hearts", type: "notes", page: 1 });
    const tabs = screen.getByRole("navigation", { name: es["saved.tabs"] });
    expect(within(tabs).getByRole("link", { name: es["saved.tab.hearts"] })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(tabs).getByRole("link", { name: es["saved.tab.saved"] })).toHaveAttribute(
      "href",
      "/plataforma/guardados?tipo=recuerdos",
    );
    const types = screen.getByRole("navigation", { name: es["saved.types"] });
    expect(within(types).getByRole("link", { name: es["saved.type.notes"] })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(types).getByRole("link", { name: es["saved.type.recipes"] })).toHaveAttribute(
      "href",
      "/plataforma/guardados?pestana=corazones",
    );
    expect(await screen.findByText(es["saved.empty.hearts.notes"])).toBeInTheDocument();
    expect(screen.getByRole("link", { name: es["saved.browse.notes"] })).toHaveAttribute("href", "/memorias");
  });

  it("shows saved recipes as recipe cards", async () => {
    server.use(
      http.get("*/api/collections/bookmarks/records", () => list([{ target: "recipes/r1" }])),
      http.get("*/api/collections/recipes/records", () =>
        list([
          { id: "r1", collectionId: "c", status: "published", title: "Cabrito", slug: "cabrito", cover: "" },
        ]),
      ),
    );
    renderView({ tab: "saved", type: "recipes", page: 1 });
    expect(await screen.findByRole("link", { name: /Cabrito/ })).toHaveAttribute("href", "/recetas/cabrito");
  });
});
