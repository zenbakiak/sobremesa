import type { Taxonomy, Term } from "@sobremesa/shared";
import { describe, expect, it } from "vitest";
import { NO_USE, inRecords, inUse, moveTargets, movedText, reorder, taxonomyOrder, usesText } from "./terms";

const term = (id: string, name: string, extra: Partial<Term> = {}) =>
  ({
    id,
    taxonomy: "tx1",
    key: id,
    name: { es: name },
    parent: "",
    meta: null,
    sort: 0,
    active: true,
    ...extra,
  }) as unknown as Term;

const terms = [
  term("nl", "Nuevo León"),
  term("mty", "Monterrey", { parent: "nl" }),
  term("centro", "Centro", { parent: "mty" }),
  term("coah", "Coahuila"),
  term("tamps", "Tamaulipas"),
  term("cuaresma", "Cuaresma", { taxonomy: "tx2" }),
];
const ids = (list: Term[]) => list.map((t) => t.id);

describe("moveTargets", () => {
  it("offers the other terms of the same taxonomy that are not under the moved one", () => {
    expect(ids(moveTargets(terms, terms[0]))).toEqual(["coah", "tamps"]);
    expect(ids(moveTargets(terms, terms[1]))).toEqual(["nl", "coah", "tamps"]);
    expect(ids(moveTargets(terms, terms[2]))).toEqual(["nl", "mty", "coah", "tamps"]);
  });

  it("filters by name or key, accents and case aside", () => {
    expect(ids(moveTargets(terms, terms[3], "  NUEVO leon"))).toEqual(["nl"]);
    expect(ids(moveTargets(terms, terms[3], "tamps"))).toEqual(["tamps"]);
    expect(ids(moveTargets(terms, terms[3], "nada"))).toEqual([]);
  });
});

describe("reorder", () => {
  const list = [term("a", "A", { sort: 0 }), term("b", "B", { sort: 1 }), term("c", "C", { sort: 2 })];

  it("swaps a term with its neighbour", () => {
    expect(reorder(list, "b", -1)).toEqual([
      { id: "b", sort: 0 },
      { id: "a", sort: 1 },
    ]);
    expect(reorder(list, "b", 1)).toEqual([
      { id: "c", sort: 1 },
      { id: "b", sort: 2 },
    ]);
  });

  it("renumbers equal sorts and does nothing at either end", () => {
    const same = list.map((t) => ({ ...t, sort: 5 }));
    expect(reorder(same, "a", 1)).toEqual([
      { id: "b", sort: 0 },
      { id: "a", sort: 1 },
      { id: "c", sort: 2 },
    ]);
    expect(reorder(list, "a", -1)).toEqual([]);
    expect(reorder(list, "c", 1)).toEqual([]);
    expect(reorder(list, "z", 1)).toEqual([]);
  });
});

describe("uses", () => {
  it("is in use when any of the four counts is not zero", () => {
    expect(inUse(NO_USE)).toBe(false);
    for (const k of ["recipes", "notes", "ingredients", "children"] as const)
      expect(inUse({ ...NO_USE, [k]: 1 })).toBe(true);
  });

  it("says recipes and memories, and ingredients and children only when there are any", () => {
    expect(usesText(NO_USE)).toBe("0 recetas, 0 memorias");
    expect(usesText({ recipes: 1, notes: 2, ingredients: 0, children: 1 })).toBe(
      "1 receta, 2 memorias, 1 valor hijo",
    );
    expect(usesText({ recipes: 3, notes: 1, ingredients: 2, children: 0 })).toBe(
      "3 recetas, 1 memoria, 2 ingredientes",
    );
  });

  it("names only what a move changed", () => {
    expect(movedText({ recipes: 2, notes: 1, ingredients: 0, children: 0 })).toBe("2 recetas y 1 memoria");
    expect(movedText({ recipes: 0, notes: 0, ingredients: 0, children: 3 })).toBe("3 valores hijos");
    expect(movedText({ recipes: 1, notes: 0, ingredients: 2, children: 1 })).toBe(
      "1 receta, 2 ingredientes y 1 valor hijo",
    );
    expect(movedText(NO_USE)).toBe("");
  });
});

describe("taxonomyOrder", () => {
  const tax = (id: string, hidden: boolean) => ({ id, hidden }) as unknown as Taxonomy;

  it("lists the visible taxonomies first and the hidden ones last, each part keeping its order", () => {
    const list = [tax("a", true), tax("b", false), tax("c", true), tax("d", false)];
    expect(taxonomyOrder(list).map((x) => x.id)).toEqual(["b", "d", "a", "c"]);
  });
});

describe("inRecords", () => {
  it("is true only when a recipe or a memory has the term", () => {
    expect(inRecords(NO_USE)).toBe(false);
    expect(inRecords({ ...NO_USE, ingredients: 3, children: 1 })).toBe(false);
    expect(inRecords({ ...NO_USE, recipes: 1 })).toBe(true);
    expect(inRecords({ ...NO_USE, notes: 1 })).toBe(true);
  });
});
