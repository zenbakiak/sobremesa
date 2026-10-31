import { describe, expect, it } from "vitest";
import type { Taxonomy, Term } from "@sobremesa/shared";
import { parseListParams, recipesHref, resolveFilters } from "./filters";

describe("parseListParams", () => {
  it("reads the page and the term refs", () => {
    expect(parseListParams({ page: "3", terms: "region:monterrey,season:cuaresma" })).toEqual({
      page: 3,
      refs: ["region:monterrey", "season:cuaresma"],
    });
    expect(parseListParams({ terms: ["region:monterrey", "diet:vegana"] }).refs).toEqual([
      "region:monterrey",
      "diet:vegana",
    ]);
  });

  it("falls back to page 1 for anything but a positive integer", () => {
    for (const page of [undefined, "0", "-2", "1.5", "dos", ["4", "5"]]) {
      expect(parseListParams({ page }).page).toBe(Array.isArray(page) ? 4 : 1);
    }
  });
});

describe("recipesHref", () => {
  it("keeps the filter readable and omits defaults", () => {
    expect(recipesHref({})).toBe("/recetas");
    expect(recipesHref({ page: 1, refs: [] })).toBe("/recetas");
    expect(recipesHref({ refs: ["region:monterrey"] })).toBe("/recetas?terms=region:monterrey");
    expect(recipesHref({ page: 2, refs: ["region:monterrey", "season:cuaresma"] })).toBe(
      "/recetas?terms=region:monterrey,season:cuaresma&page=2",
    );
  });

  it("round-trips through parseListParams", () => {
    const state = { page: 4, refs: ["dish_type:main_dish", "region:linares"] };
    const qs = new URLSearchParams(recipesHref(state).split("?")[1]);
    expect(parseListParams(Object.fromEntries(qs))).toEqual(state);
  });
});

describe("resolveFilters", () => {
  const taxonomy = {
    taxonomies: [{ id: "tx1", key: "region", name: { es: "Región" }, sort: 0 } as Taxonomy],
    terms: [
      { id: "t1", taxonomy: "tx1", key: "monterrey", name: { es: "Monterrey" }, active: true } as Term,
      { id: "t2", taxonomy: "tx1", key: "linares", name: { es: "Linares" }, active: false } as Term,
    ],
  };

  it("names the chosen terms and gives their ids, skipping unknown refs", () => {
    expect(resolveFilters(["region:linares", "region:nada", "region:monterrey"], taxonomy)).toEqual({
      active: [
        { ref: "region:linares", name: "Linares" },
        { ref: "region:monterrey", name: "Monterrey" },
      ],
      termIds: ["t2", "t1"],
    });
  });
});
