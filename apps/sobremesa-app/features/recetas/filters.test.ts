import { describe, expect, it } from "vitest";
import { parseListParams, recipesHref } from "./filters";

describe("parseListParams", () => {
  it("reads the page and the term ref", () => {
    expect(parseListParams({ page: "3", terms: "region:monterrey" })).toEqual({
      page: 3,
      term: "region:monterrey",
    });
    expect(parseListParams({})).toEqual({ page: 1, term: "" });
  });

  it("keeps only the first term of an old link with several, repeated or comma-separated", () => {
    expect(parseListParams({ terms: "region:monterrey,season:cuaresma" }).term).toBe("region:monterrey");
    expect(parseListParams({ terms: ["diet:vegana", "region:monterrey"] }).term).toBe("diet:vegana");
    expect(parseListParams({ terms: "malo,region:linares" }).term).toBe("region:linares");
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
    expect(recipesHref({ page: 1, term: "" })).toBe("/recetas");
    expect(recipesHref({ term: "region:monterrey" })).toBe("/recetas?terms=region:monterrey");
    expect(recipesHref({ page: 2, term: "region:monterrey" })).toBe("/recetas?terms=region:monterrey&page=2");
  });

  it("round-trips through parseListParams", () => {
    const state = { page: 4, term: "dish_type:main_dish" };
    const qs = new URLSearchParams(recipesHref(state).split("?")[1]);
    expect(parseListParams(Object.fromEntries(qs))).toEqual(state);
  });
});
