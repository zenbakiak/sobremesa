import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import es from "@/messages/es.json";
import type { SearchState } from "../params";
import { SearchPagination } from "./SearchPagination";

const state: SearchState = {
  q: "pan",
  refs: ["region:sur_nl"],
  ingredients: ["huevo"],
  difficulty: "easy",
  page: 1,
};
const link = (name: string) => screen.queryByRole("link", { name: new RegExp(name) });

describe("SearchPagination", () => {
  it("shows nothing when everything fits on page 1", () => {
    const { container } = render(<SearchPagination state={state} hasMore={false} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("has no previous link on page 1, and a next link that keeps the filters", () => {
    render(<SearchPagination state={state} hasMore />);
    expect(link(es["recipes.previous"])).not.toBeInTheDocument();
    expect(link(es["recipes.next"])).toHaveAttribute(
      "href",
      "/buscar?q=pan&terms=region:sur_nl&ingredients=huevo&difficulty=easy&page=2",
    );
    expect(screen.getByText("Página 1")).toBeInTheDocument();
  });

  it("has no next link without more results, and a previous link that keeps the filters", () => {
    render(<SearchPagination state={{ ...state, page: 3 }} hasMore={false} />);
    expect(link(es["recipes.next"])).not.toBeInTheDocument();
    expect(link(es["recipes.previous"])).toHaveAttribute(
      "href",
      "/buscar?q=pan&terms=region:sur_nl&ingredients=huevo&difficulty=easy&page=2",
    );
    // Page 2 back to page 1 drops the page from the URL.
    render(<SearchPagination state={{ ...state, page: 2 }} hasMore />);
    expect(screen.getAllByRole("link", { name: new RegExp(es["recipes.previous"]) })[1]).toHaveAttribute(
      "href",
      "/buscar?q=pan&terms=region:sur_nl&ingredients=huevo&difficulty=easy",
    );
  });
});
