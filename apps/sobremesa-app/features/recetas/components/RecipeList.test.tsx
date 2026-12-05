import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Taxonomy, Term } from "@sobremesa/shared";
import type { RecipeCardData } from "@/components/RecipeCard";
import es from "@/messages/es.json";
import type { RecipePage } from "../queries";
import { RecipeList } from "./RecipeList";

const taxonomy = {
  taxonomies: [{ id: "tx1", key: "season", name: { es: "Temporada" }, sort: 0, hidden: false } as Taxonomy],
  terms: [
    { id: "t1", taxonomy: "tx1", key: "navidad", name: { es: "Navidad" }, sort: 0, active: true } as Term,
    { id: "t2", taxonomy: "tx1", key: "otono", name: { es: "Otoño" }, sort: 1, active: true } as Term,
  ],
};
const navidad = { ref: "season:navidad", name: "Navidad" };
const otono = { ref: "season:otono", name: "Otoño" };
const recipe = {
  id: "r1",
  collectionId: "c",
  slug: "tamal",
  title: "Tamal",
  summary: "",
  cover: "",
} as RecipeCardData;
const list = (items: RecipeCardData[]): RecipePage => ({
  items,
  page: 1,
  totalPages: 1,
  totalItems: items.length,
});

function renderList(items: RecipeCardData[], selected: typeof navidad | null) {
  render(<RecipeList list={list(items)} taxonomy={taxonomy} popular={[navidad]} selected={selected} />);
  return screen.getByRole("navigation", { name: es["recipes.termsNav"] });
}

describe("RecipeList", () => {
  it("marks Todas without a term", () => {
    const nav = renderList([recipe], null);
    expect(within(nav).getByRole("link", { name: es["recipes.all"] })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(nav).getByRole("link", { name: "Navidad" })).not.toHaveAttribute("aria-current");
    expect(within(nav).getByRole("button", { name: es["recipes.other"] })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "1 receta" })).toBeInTheDocument();
  });

  it("marks the chosen pill of the row", () => {
    const nav = renderList([recipe], navidad);
    expect(within(nav).getByRole("link", { name: "Navidad" })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("link", { name: es["recipes.all"] })).toHaveAttribute("href", "/recetas");
  });

  it("names Otros after a term outside the row", () => {
    const nav = renderList([recipe], otono);
    expect(within(nav).getByRole("button", { name: "Otros: Otoño" })).toBeInTheDocument();
    expect(within(nav).queryAllByRole("link", { current: "page" })).toHaveLength(0);
  });

  it("offers every recipe when the term has none", () => {
    renderList([], navidad);
    expect(screen.getByText(es["recipes.emptyTerm"])).toBeInTheDocument();
    expect(screen.getByRole("link", { name: es["recipes.showAll"] })).toHaveAttribute("href", "/recetas");
    expect(screen.queryByText(es["recipes.empty"])).not.toBeInTheDocument();
  });

  it("says there are no recipes yet without a term", () => {
    renderList([], null);
    expect(screen.getByText(es["recipes.empty"])).toBeInTheDocument();
    expect(screen.queryByText(es["recipes.emptyTerm"])).not.toBeInTheDocument();
  });
});
