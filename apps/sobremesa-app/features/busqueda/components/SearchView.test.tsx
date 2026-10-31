import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ActiveFilter } from "@/components/ActiveFilters";
import type { RecipeCardData } from "@/components/RecipeCard";
import es from "@/messages/es.json";
import type { SearchState } from "../params";
import type { SearchResult } from "../queries";
import { SearchView } from "./SearchView";

// next/form needs the app router; a plain form is what it renders without JavaScript anyway.
vi.mock("next/form", () => ({ default: (props: React.ComponentProps<"form">) => <form {...props} /> }));

const empty: SearchState = { q: "", refs: [], ingredients: [], difficulty: "", page: 1 };
const recipe = { id: "r1", collectionId: "sm_recipes", slug: "pozole", title: "Pozole rojo", cover: "" };
const page = (over: Partial<SearchResult> = {}): SearchResult => ({
  items: [],
  page: 1,
  hasMore: false,
  ...over,
});
const chip = { key: "region:sur_nl", name: "Región Sur", href: "/buscar?q=pan" };

function renderView(state: SearchState, result: SearchResult | null, chips: ActiveFilter[] = []) {
  render(<SearchView state={state} result={result} filters={[]} ingredients={[]} chips={chips} />);
  return screen.getByRole("heading", { level: 2 });
}

describe("SearchView", () => {
  it("says the search failed in an alert, without results or pages", () => {
    renderView({ ...empty, q: "pan" }, null);
    expect(screen.getByRole("alert")).toHaveTextContent(es["search.error"]);
    expect(screen.queryByRole("navigation", { name: es["search.pagination"] })).not.toBeInTheDocument();
  });

  it("suggests other words when the text finds nothing", () => {
    const count = renderView({ ...empty, q: "zzz" }, page());
    expect(count).toHaveTextContent(es["search.none"]);
    expect(count).toHaveAttribute("aria-live", "polite");
    expect(screen.getByText(es["search.empty"])).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("suggests removing filters when the filters find nothing", () => {
    renderView({ ...empty, refs: ["region:sur_nl"] }, page(), [chip]);
    expect(screen.getByText(es["search.emptyFiltered"])).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: es["recipes.remove"].replace("{name}", "Región Sur") }),
    ).toBeInTheDocument();
  });

  it("offers the first page when the page is past the last one", () => {
    renderView({ ...empty, q: "pan", page: 4 }, page({ page: 4 }));
    expect(screen.queryByText(es["search.empty"])).not.toBeInTheDocument();
    expect(screen.getByText(es["search.pastEnd"], { exact: false })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: es["search.firstPage"] })).toHaveAttribute(
      "href",
      "/buscar?q=pan",
    );
    // No "previous" pointing to another empty page: only the way back to page 1.
    expect(screen.queryByRole("navigation", { name: es["search.pagination"] })).not.toBeInTheDocument();
  });

  it("shows the results with their count", () => {
    const count = renderView({ ...empty, q: "pozole" }, page({ items: [recipe as RecipeCardData] }));
    expect(count).toHaveTextContent("1 receta encontrada");
    expect(screen.getByRole("heading", { level: 3, name: "Pozole rojo" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Pozole rojo/ })).toHaveAttribute("href", "/recetas/pozole");
  });
});
