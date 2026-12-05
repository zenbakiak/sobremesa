import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Taxonomy, Term } from "@sobremesa/shared";
import type { RecipeCardData } from "@/components/RecipeCard";
import es from "@/messages/es.json";
import type { SearchState } from "../params";
import type { SearchResult } from "../queries";
import { SearchView } from "./SearchView";

const empty: SearchState = { q: "", term: "", page: 1 };
const taxonomy = {
  taxonomies: [{ id: "tx1", key: "region", name: { es: "Región" }, sort: 0, hidden: false } as Taxonomy],
  terms: [
    { id: "t1", taxonomy: "tx1", key: "sur_nl", name: { es: "Región Sur" }, sort: 0, active: true } as Term,
  ],
};
const surNl = { ref: "region:sur_nl", name: "Región Sur" };
const recipe = {
  id: "r1",
  collectionId: "sm_recipes",
  slug: "pozole",
  title: "Pozole rojo",
  summary: "Maíz en caldo de guajillo.",
  cover: "",
  expand: { terms: [{ ...taxonomy.terms[0], expand: { taxonomy: taxonomy.taxonomies[0] } }] },
} as unknown as RecipeCardData;
const page = (over: Partial<SearchResult> = {}): SearchResult => ({
  items: [],
  page: 1,
  hasMore: false,
  ...over,
});

function renderView(state: SearchState, result: SearchResult | null, selected: typeof surNl | null = null) {
  render(
    <SearchView state={state} result={result} taxonomy={taxonomy} popular={[surNl]} selected={selected} />,
  );
}

describe("SearchView", () => {
  it("says what it shows for a text, with the rows and the count for screen readers", () => {
    renderView({ ...empty, q: "pozole" }, page({ items: [recipe] }));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(es["recipes.heading"]);
    expect(
      screen.getByRole("heading", { level: 2, name: "Mostrando resultados relacionados con: “pozole”" }),
    ).toBeInTheDocument();
    expect(screen.getByText("1 receta encontrada")).toHaveAttribute("aria-live", "polite");
    expect(screen.getByRole("link", { name: "Pozole rojo" })).toHaveAttribute("href", "/recetas/pozole");
  });

  it("keeps the text in the pills and in each recipe's tags", () => {
    renderView({ ...empty, q: "pozole" }, page({ items: [recipe] }));
    const nav = screen.getByRole("navigation", { name: es["recipes.termsNav"] });
    expect(within(nav).getByRole("link", { name: es["recipes.all"] })).toHaveAttribute(
      "href",
      "/buscar?q=pozole",
    );
    expect(screen.getByRole("link", { name: "Ver recetas de Región Sur" })).toHaveAttribute(
      "href",
      "/buscar?q=pozole&terms=region:sur_nl",
    );
  });

  it("shows Buscar2Vacio instead of the pills when the text finds nothing", () => {
    renderView({ ...empty, q: "sushi" }, page());
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
      "No se encontraron resultados para sushi",
    );
    expect(screen.getByRole("link", { name: es["search.allRecipes"] })).toHaveAttribute("href", "/recetas");
    expect(screen.queryByRole("navigation", { name: es["recipes.termsNav"] })).not.toBeInTheDocument();
  });

  it("offers every recipe of the text when its term finds nothing", () => {
    renderView({ ...empty, q: "pan", term: surNl.ref }, page(), surNl);
    expect(screen.getByText(es["recipes.emptyTerm"])).toBeInTheDocument();
    expect(screen.getByRole("link", { name: es["recipes.showAll"] })).toHaveAttribute(
      "href",
      "/buscar?q=pan",
    );
  });

  it("says the search failed in an alert, without rows or pages", () => {
    renderView({ ...empty, q: "pan" }, null);
    expect(screen.getByRole("alert")).toHaveTextContent(es["search.error"]);
    expect(screen.queryByRole("navigation", { name: es["search.pagination"] })).not.toBeInTheDocument();
  });

  it("offers the first page when the page is past the last one", () => {
    renderView({ ...empty, q: "pan", page: 4 }, page({ page: 4 }));
    expect(screen.queryByText(/No se encontraron/)).not.toBeInTheDocument();
    expect(screen.getByText(es["search.pastEnd"], { exact: false })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: es["search.firstPage"] })).toHaveAttribute(
      "href",
      "/buscar?q=pan",
    );
    expect(screen.queryByRole("navigation", { name: es["search.pagination"] })).not.toBeInTheDocument();
  });

  it("without a text, has no 'Mostrando resultados' line", () => {
    renderView(empty, page({ items: [recipe] }));
    expect(screen.queryByText(/Mostrando resultados/)).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "1 receta encontrada" })).toBeInTheDocument();
  });
});
