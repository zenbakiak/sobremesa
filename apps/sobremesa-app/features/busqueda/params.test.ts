import { describe, expect, it } from "vitest";
import { buildSearchParams, hasSearch, parseSearchParams, searchHref, type SearchState } from "./params";

const empty: SearchState = { q: "", term: "", page: 1 };

describe("parseSearchParams", () => {
  it("reads the text, the term and the page", () => {
    expect(
      parseSearchParams({ q: "  machacado con huevo ", terms: "season:cuaresma_mx", page: "3" }),
    ).toEqual({
      q: "machacado con huevo",
      term: "season:cuaresma_mx",
      page: 3,
    });
  });

  it("keeps only the first term of an old link with several, repeated or comma-separated", () => {
    expect(parseSearchParams({ terms: "season:cuaresma_mx,region:sur_nl" }).term).toBe("season:cuaresma_mx");
    expect(parseSearchParams({ terms: ["dish_type:soup", "region:sur_nl"] }).term).toBe("dish_type:soup");
  });

  it("ignores the old ingredient and difficulty filters", () => {
    expect(parseSearchParams({ q: "pan", ingredients: "huevo", difficulty: "easy" })).toEqual({
      ...empty,
      q: "pan",
    });
  });

  it("drops malformed refs and invalid pages", () => {
    for (const page of ["0", "-2", "dos", "1.5", ""]) {
      expect(parseSearchParams({ terms: "sin-taxonomia,a:b:c", page })).toEqual(empty);
    }
  });

  it("takes the first value of a repeated q or page", () => {
    expect(parseSearchParams({ q: ["pozole", "tamales"], page: ["2", "5"] })).toEqual({
      ...empty,
      q: "pozole",
      page: 2,
    });
  });
});

describe("buildSearchParams", () => {
  it("leaves out empty values and page 1", () => {
    expect(buildSearchParams({})).toBe("");
    expect(buildSearchParams(empty)).toBe("");
    expect(searchHref(empty)).toBe("/buscar");
  });

  it("keeps ':' readable", () => {
    expect(buildSearchParams({ q: "pan de muerto", term: "dish_type:soup", page: 2 })).toBe(
      "q=pan+de+muerto&terms=dish_type:soup&page=2",
    );
  });

  it("escapes what could break the query string", () => {
    expect(searchHref({ q: "a&b=c?" })).toBe("/buscar?q=a%26b%3Dc%3F");
  });

  it("round-trips through the URL", () => {
    const state = { q: "cabrito & frijoles", term: "region:sur_nl", page: 4 };
    const parsed = parseSearchParams(Object.fromEntries(new URLSearchParams(buildSearchParams(state))));
    expect(parsed).toEqual(state);
  });
});

describe("hasSearch", () => {
  it("is false only for the bare page", () => {
    expect(hasSearch(empty)).toBe(false);
    expect(hasSearch({ ...empty, q: "x" })).toBe(true);
    expect(hasSearch({ ...empty, term: "a:b" })).toBe(true);
    expect(hasSearch({ ...empty, page: 2 })).toBe(true);
  });
});
