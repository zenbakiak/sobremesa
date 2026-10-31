import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Taxonomy, Term } from "@sobremesa/shared";
import { server } from "@/lib/test/msw";
import { getTaxonomy, parseTermRefs, resolveTermRefs, taxonomyFilters, termRef } from "./taxonomy";

const tax = (id: string, key: string, es: string, sort: number) =>
  ({ id, key, name: { es }, sort }) as Taxonomy;
const term = (id: string, taxonomy: string, key: string, es: string, sort = 0, active = true) =>
  ({ id, taxonomy, key, name: { es }, sort, active }) as Term;

const data = {
  taxonomies: [
    tax("tx2", "season", "Temporada", 6),
    tax("tx1", "region", "Región", 3),
    tax("tx3", "ingredient_category", "Categoría de ingrediente", 8),
    tax("tx4", "diet", "Dieta", 4),
  ],
  terms: [
    term("t1", "tx1", "monterrey", "Monterrey", 1),
    term("t2", "tx1", "linares", "Linares", 0),
    term("t3", "tx1", "cadereyta", "Cadereyta", 0, false),
    term("t4", "tx2", "cuaresma", "Cuaresma"),
    term("t5", "tx3", "lacteos", "Lácteos"),
    term("t6", "tx4", "vegana", "Vegana", 0, false),
  ],
};

describe("termRef", () => {
  it("names a term by its taxonomy and key", () => {
    expect(termRef({ key: "monterrey" }, "region")).toBe("region:monterrey");
    expect(termRef({ key: "monterrey" }, undefined)).toBe("");
  });
});

describe("parseTermRefs", () => {
  it("accepts repeated and comma-separated values, deduplicated", () => {
    expect(parseTermRefs(["region:monterrey", "season:cuaresma,region:monterrey"])).toEqual([
      "region:monterrey",
      "season:cuaresma",
    ]);
    expect(parseTermRefs(" region:linares , ")).toEqual(["region:linares"]);
  });

  it("drops values that are not taxonomy:key", () => {
    expect(parseTermRefs(['monterrey,region:"x"||1,:a,b:', "dish_type:main_dish"])).toEqual([
      "dish_type:main_dish",
    ]);
    expect(parseTermRefs(undefined)).toEqual([]);
  });
});

describe("taxonomyFilters", () => {
  it("lists taxonomies in order with their active terms, without the ingredient classification", () => {
    expect(taxonomyFilters(data)).toEqual([
      {
        key: "region",
        name: "Región",
        terms: [
          { ref: "region:linares", name: "Linares" },
          { ref: "region:monterrey", name: "Monterrey" },
        ],
      },
      { key: "season", name: "Temporada", terms: [{ ref: "season:cuaresma", name: "Cuaresma" }] },
    ]);
  });
});

describe("resolveTermRefs", () => {
  it("finds terms by taxonomy:key, inactive ones included, and drops unknown refs", () => {
    const ids = resolveTermRefs(["region:cadereyta", "season:monterrey", "season:cuaresma"], data).map(
      (t) => t.id,
    );
    expect(ids).toEqual(["t3", "t4"]);
  });
});

describe("getTaxonomy", () => {
  afterEach(() => vi.restoreAllMocks());

  it("loads every taxonomy and term", async () => {
    const page = (items: unknown[]) => ({
      page: 1,
      perPage: 1000,
      totalItems: items.length,
      totalPages: 1,
      items,
    });
    server.use(
      http.get("*/api/collections/taxonomies/records", () => HttpResponse.json(page(data.taxonomies))),
      http.get("*/api/collections/terms/records", () => HttpResponse.json(page(data.terms))),
    );
    expect(await getTaxonomy()).toEqual(data);
  });

  it("returns no taxonomy and logs when PocketBase fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(
      http.get("*/api/collections/taxonomies/records", () => HttpResponse.json({}, { status: 500 })),
      http.get("*/api/collections/terms/records", () => HttpResponse.json({}, { status: 500 })),
    );
    expect(await getTaxonomy()).toEqual({ taxonomies: [], terms: [] });
    expect(log).toHaveBeenCalledWith("taxonomy: could not load taxonomies and terms", expect.anything());
  });
});
