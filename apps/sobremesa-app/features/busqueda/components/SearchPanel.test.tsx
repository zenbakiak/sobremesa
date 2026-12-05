import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import es from "@/messages/es.json";
import { server } from "@/lib/test/msw";
import { SearchPanel } from "./SearchPanel";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
const { track } = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock("@/lib/analytics", () => ({ track }));

const recipes = [
  { id: "r1", slug: "pozole-rojo", title: "Pozole rojo" },
  { id: "r2", slug: "pan-de-pulque", title: "Pan de pulque" },
];

/** Fake PocketBase: recipes whose title contains the text of the filter (all of them without one). */
function suggestions(filters: string[] = []) {
  server.use(
    http.get("*/api/collections/recipes/records", ({ request }) => {
      const filter = new URL(request.url).searchParams.get("filter") ?? "";
      filters.push(filter);
      const q = /title ~ "(.*)"/.exec(filter)?.[1]?.toLowerCase() ?? "";
      const items = recipes.filter((r) => r.title.toLowerCase().includes(q));
      return HttpResponse.json({ page: 1, perPage: 5, totalItems: items.length, totalPages: 1, items });
    }),
  );
}

async function openPanel() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SearchPanel />
    </QueryClientProvider>,
  );
  const trigger = screen.getByRole("link", { name: es["nav.search"] });
  await userEvent.click(trigger);
  const input = screen.getByRole("combobox", { name: es["nav.search"] });
  return { trigger, input };
}

const option = (name: string | RegExp) => screen.findByRole("option", { name });

describe("SearchPanel", () => {
  beforeEach(() => {
    localStorage.clear();
    push.mockClear();
    track.mockClear();
  });
  afterEach(() => vi.restoreAllMocks());

  it("is a link to /buscar that opens the panel with the focus in the search box", async () => {
    suggestions();
    const { trigger, input } = await openPanel();
    expect(trigger).toHaveAttribute("href", "/buscar");
    expect(screen.getByRole("dialog", { name: es["nav.search"] })).toBeInTheDocument();
    expect(input).toHaveFocus();
    expect(input).toHaveAttribute("placeholder", es["search.placeholder"]);
    // Without text it suggests the newest published recipes.
    expect(await option(`${es["search.suggestionLabel"]} Pozole rojo`)).toBeInTheDocument();
  });

  it("suggests published recipes whose title matches what is typed", async () => {
    const filters: string[] = [];
    suggestions(filters);
    const { input } = await openPanel();
    await userEvent.type(input, "pulque");
    expect(await option(/Pan de pulque/)).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole("option", { name: /Pozole rojo/ })).not.toBeInTheDocument(),
    );
    expect(filters).toContain('status = "published" && title ~ "pulque"');
    // Debounced: no query per key.
    expect(filters).not.toContain('status = "published" && title ~ "pul"');
  });

  it("moves through the options with the arrows and opens the chosen recipe with Enter", async () => {
    suggestions();
    const { input } = await openPanel();
    await option(/Pan de pulque/);
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    const second = screen.getByRole("option", { name: /Pan de pulque/ });
    expect(input).toHaveAttribute("aria-activedescendant", second.id);
    expect(second).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowDown}"); // wraps around to the first
    expect(input).toHaveAttribute("aria-activedescendant", screen.getByRole("option", { name: /Pozole/ }).id);
    await userEvent.keyboard("{ArrowUp}{Enter}");
    expect(push).toHaveBeenCalledWith("/recetas/pan-de-pulque");
    expect(track).not.toHaveBeenCalled(); // opening a recipe is not a search
    expect(localStorage.getItem("sobremesa.recentSearches")).toBeNull();
  });

  it("searches the typed text with Enter and remembers it", async () => {
    suggestions();
    const { input } = await openPanel();
    await userEvent.type(input, "mole & arroz{Enter}");
    expect(push).toHaveBeenCalledWith("/buscar?q=mole+%26+arroz");
    // Without the text: it is what the person wrote.
    expect(track.mock.calls).toEqual([["search_submitted"]]);
    expect(JSON.parse(localStorage.getItem("sobremesa.recentSearches") ?? "")).toEqual(["mole & arroz"]);
  });

  it("closes with Escape and gives the focus back to the magnifier", async () => {
    suggestions();
    const { trigger } = await openPanel();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
  });

  it("shows recent searches, searches one again and deletes another", async () => {
    suggestions();
    localStorage.setItem(
      "sobremesa.recentSearches",
      JSON.stringify(["Chilaquiles verdes", "Pozole de Jalisco"]),
    );
    await openPanel();
    const recent = await option(`${es["search.recentLabel"]} Chilaquiles verdes`);
    expect(recent).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole("button", { name: es["search.removeRecent"].replace("{q}", "Pozole de Jalisco") }),
    );
    expect(screen.queryByRole("option", { name: /Pozole de Jalisco/ })).not.toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("sobremesa.recentSearches") ?? "")).toEqual([
      "Chilaquiles verdes",
    ]);

    await userEvent.click(recent);
    expect(push).toHaveBeenCalledWith("/buscar?q=Chilaquiles+verdes");
  });

  it("after deleting a recent with the keyboard, moves the focus to the next delete button, then to the input", async () => {
    suggestions();
    localStorage.setItem("sobremesa.recentSearches", JSON.stringify(["Uno", "Dos"]));
    const { input } = await openPanel();
    const remove = (q: string) =>
      screen.getByRole("button", { name: es["search.removeRecent"].replace("{q}", q) });
    await option(/Uno/);

    remove("Uno").focus();
    await userEvent.keyboard("{Enter}");
    expect(screen.queryByRole("option", { name: /Uno/ })).not.toBeInTheDocument();
    expect(remove("Dos")).toHaveFocus();

    await userEvent.keyboard("{Enter}");
    expect(screen.queryByRole("option", { name: /Dos/ })).not.toBeInTheDocument();
    expect(input).toHaveFocus();
  });

  it("opens and searches when the browser denies localStorage, remembering nothing", async () => {
    suggestions();
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });
    const { input } = await openPanel();
    expect(screen.getByRole("dialog", { name: es["nav.search"] })).toBeInTheDocument();
    await userEvent.type(input, "tamales{Enter}");
    expect(push).toHaveBeenCalledWith("/buscar?q=tamales");
  });

  it("still searches when saving the recent search exceeds the quota", async () => {
    suggestions();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    const { input } = await openPanel();
    await userEvent.type(input, "tamales{Enter}");
    expect(push).toHaveBeenCalledWith("/buscar?q=tamales");
  });
});
