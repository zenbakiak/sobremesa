import { describe, expect, it } from "vitest";
import type { Taxonomy, Term } from "@sobremesa/shared";
import { popularTerms, selectedTerm, termPills } from "./term-pills";

const tax = (id: string, key: string, es: string, sort: number, hidden = false) =>
  ({ id, key, name: { es }, sort, hidden }) as Taxonomy;
const term = (id: string, taxonomy: string, key: string, es: string, active = true) =>
  ({ id, taxonomy, key, name: { es }, sort: 0, active }) as Term;

const taxonomy = {
  taxonomies: [
    tax("tx1", "season", "Temporada", 2),
    tax("tx2", "region", "Región", 1),
    tax("tx3", "secret", "Oculta", 3, true),
  ],
  terms: [
    term("t1", "tx1", "navidad", "Navidad"),
    term("t2", "tx1", "otono", "Otoño"),
    term("t3", "tx1", "invierno", "Invierno"),
    term("t4", "tx2", "linares", "Linares"),
    term("t5", "tx2", "cadereyta", "Cadereyta", false),
    term("t6", "tx3", "x", "Oculto"),
  ],
};

describe("popularTerms", () => {
  it("ranks the visible terms by how many recipes have them, ties by name", () => {
    const recipes = [["t1", "t4"], ["t1", "t2"], ["t3", "t1"], ["t4"], ["t2"]];
    expect(popularTerms(recipes, taxonomy).map((p) => p.name)).toEqual([
      "Navidad",
      "Linares",
      "Otoño",
      "Invierno",
    ]);
  });

  it("leaves out inactive terms, hidden taxonomies, unknown ids and terms no recipe has", () => {
    const recipes = [["t5", "t5", "t6", "nada"], ["t6"], ["t4"]];
    expect(popularTerms(recipes, taxonomy)).toEqual([{ ref: "region:linares", name: "Linares" }]);
  });

  it("counts a term once per recipe and keeps the first `limit`", () => {
    expect(popularTerms([["t3", "t3", "t3"], ["t2"], ["t2"]], taxonomy, 1)).toEqual([
      { ref: "season:otono", name: "Otoño" },
    ]);
  });
});

describe("selectedTerm", () => {
  it("names the term of a ref with its id", () => {
    expect(selectedTerm("region:linares", taxonomy)).toEqual({
      id: "t4",
      ref: "region:linares",
      name: "Linares",
    });
  });

  it("is null for no ref, a ref no term has, an inactive term or one of a hidden taxonomy", () => {
    expect(selectedTerm("", taxonomy)).toBeNull();
    expect(selectedTerm("region:nada", taxonomy)).toBeNull();
    expect(selectedTerm("region:cadereyta", taxonomy)).toBeNull();
    expect(selectedTerm("secret:x", taxonomy)).toBeNull();
  });
});

describe("termPills", () => {
  const popular = [{ ref: "season:navidad", name: "Navidad" }];
  const hrefFor = (ref: string) => (ref ? `/recetas?terms=${ref}` : "/recetas");

  it("marks Todas without a term, with plain Otros", () => {
    const pills = termPills({ popular, taxonomy, selected: null, hrefFor });
    expect(pills.row).toEqual([
      { ref: "", name: "Todas", href: "/recetas", current: true },
      { ref: "season:navidad", name: "Navidad", href: "/recetas?terms=season:navidad", current: false },
    ]);
    expect(pills.other).toEqual({ label: "Otros", current: false });
  });

  it("marks the pill of the row when the term is in it", () => {
    const pills = termPills({ popular, taxonomy, selected: popular[0], hrefFor });
    expect(pills.row.map((p) => p.current)).toEqual([false, true]);
    expect(pills.other).toEqual({ label: "Otros", current: false });
  });

  it("names and marks Otros when the term is not in the row", () => {
    const selected = { ref: "region:linares", name: "Linares" };
    const pills = termPills({ popular, taxonomy, selected, hrefFor });
    expect(pills.row.some((p) => p.current)).toBe(false);
    expect(pills.other).toEqual({ label: "Otros: Linares", current: true });
    const linares = pills.groups.flatMap((g) => g.terms).find((p) => p.ref === "region:linares");
    expect(linares).toMatchObject({ current: true, href: "/recetas?terms=region:linares" });
  });

  it("lists every visible taxonomy in its order with its active terms in the panel", () => {
    const pills = termPills({ popular, taxonomy, selected: null, hrefFor });
    expect(pills.groups.map((g) => [g.name, g.terms.map((p) => p.name)])).toEqual([
      ["Región", ["Linares"]],
      ["Temporada", ["Invierno", "Navidad", "Otoño"]],
    ]);
  });
});
