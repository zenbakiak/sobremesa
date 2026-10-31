import { describe, expect, it } from "vitest";
import type { Taxonomy, Term } from "@sobremesa/shared";
import es from "@/messages/es.json";
import {
  buildSearchParams,
  hasSearch,
  parseSearchParams,
  searchChips,
  searchHref,
  type SearchState,
} from "./params";

const empty: SearchState = { q: "", refs: [], ingredients: [], difficulty: "", page: 1 };

describe("parseSearchParams", () => {
  it("reads every field of the URL", () => {
    expect(
      parseSearchParams({
        q: "  machacado con huevo ",
        terms: "season:cuaresma_mx,region:sur_nl",
        ingredients: "huevo,harina_de_trigo",
        difficulty: "easy",
        page: "3",
      }),
    ).toEqual({
      q: "machacado con huevo",
      refs: ["season:cuaresma_mx", "region:sur_nl"],
      ingredients: ["huevo", "harina_de_trigo"],
      difficulty: "easy",
      page: 3,
    });
  });

  it("accepts terms and ingredients repeated (a form) or comma-separated (a link), without duplicates", () => {
    const s = parseSearchParams({
      terms: ["dish_type:soup", "dish_type:stew,season:cuaresma_mx", "dish_type:soup"],
      ingredients: ["huevo", "papa,huevo"],
    });
    expect(s.refs).toEqual(["dish_type:soup", "dish_type:stew", "season:cuaresma_mx"]);
    expect(s.ingredients).toEqual(["huevo", "papa"]);
  });

  it("drops malformed refs and keys, unknown difficulties and invalid pages", () => {
    for (const page of ["0", "-2", "dos", "1.5", ""]) {
      expect(
        parseSearchParams({ terms: "sin-taxonomia,a:b:c", ingredients: "a b", difficulty: "x", page }),
      ).toEqual(empty);
    }
  });

  it("takes the first value of a repeated q, difficulty or page", () => {
    expect(
      parseSearchParams({ q: ["pozole", "tamales"], difficulty: ["advanced", "easy"], page: ["2", "5"] }),
    ).toEqual({ ...empty, q: "pozole", difficulty: "advanced", page: 2 });
  });
});

describe("buildSearchParams", () => {
  it("leaves out empty values and page 1", () => {
    expect(buildSearchParams({})).toBe("");
    expect(buildSearchParams(empty)).toBe("");
    expect(searchHref(empty)).toBe("/buscar");
  });

  it("joins terms and ingredients with commas and keeps ':' readable", () => {
    expect(
      buildSearchParams({
        q: "pan de muerto",
        refs: ["dish_type:soup", "season:cuaresma_mx"],
        ingredients: ["huevo", "papa"],
        difficulty: "intermediate",
        page: 2,
      }),
    ).toBe(
      "q=pan+de+muerto&terms=dish_type:soup,season:cuaresma_mx&ingredients=huevo,papa&difficulty=intermediate&page=2",
    );
  });

  it("escapes what could break the query string", () => {
    expect(searchHref({ q: "a&b=c?" })).toBe("/buscar?q=a%26b%3Dc%3F");
  });

  it("round-trips through the URL", () => {
    const state = {
      q: "cabrito & frijoles",
      refs: ["region:sur_nl", "season:cuaresma_mx"],
      ingredients: ["huevo"],
      difficulty: "advanced" as const,
      page: 4,
    };
    const parsed = parseSearchParams(Object.fromEntries(new URLSearchParams(buildSearchParams(state))));
    expect(parsed).toEqual(state);
  });
});

describe("hasSearch", () => {
  it("is false only for the bare page", () => {
    expect(hasSearch(empty)).toBe(false);
    expect(hasSearch({ ...empty, q: "x" })).toBe(true);
    expect(hasSearch({ ...empty, refs: ["a:b"] })).toBe(true);
    expect(hasSearch({ ...empty, ingredients: ["huevo"] })).toBe(true);
    expect(hasSearch({ ...empty, difficulty: "easy" })).toBe(true);
    expect(hasSearch({ ...empty, page: 2 })).toBe(true);
  });
});

describe("searchChips", () => {
  const taxonomy = {
    taxonomies: [{ id: "tx1", key: "region" }] as Taxonomy[],
    terms: [
      { id: "t1", key: "sur_nl", taxonomy: "tx1", name: { es: "Región Sur" } },
      { id: "t2", key: "citrica", taxonomy: "tx1", name: { es: "Región Citrícola" } },
    ] as Term[],
  };
  const ingredients = [{ key: "huevo", name: "Huevo" }];

  it("names each filter and links to the search without it, back at page 1", () => {
    const s = {
      q: "pan",
      refs: ["region:sur_nl", "region:citrica", "region:nada"],
      ingredients: ["huevo", "desconocido"],
      difficulty: "easy" as const,
      page: 3,
    };
    expect(searchChips(s, taxonomy, ingredients)).toEqual([
      {
        key: "region:sur_nl",
        name: "Región Sur",
        href: "/buscar?q=pan&terms=region:citrica,region:nada&ingredients=huevo,desconocido&difficulty=easy",
      },
      {
        key: "region:citrica",
        name: "Región Citrícola",
        href: "/buscar?q=pan&terms=region:sur_nl,region:nada&ingredients=huevo,desconocido&difficulty=easy",
      },
      {
        key: "ingredient:huevo",
        name: "Huevo",
        href: "/buscar?q=pan&terms=region:sur_nl,region:citrica,region:nada&ingredients=desconocido&difficulty=easy",
      },
      {
        key: "difficulty",
        name: es["difficulty.easy"],
        href: "/buscar?q=pan&terms=region:sur_nl,region:citrica,region:nada&ingredients=huevo,desconocido",
      },
    ]);
  });

  it("has no chips without filters", () => {
    expect(searchChips({ ...empty, q: "pan" }, taxonomy, ingredients)).toEqual([]);
  });
});
