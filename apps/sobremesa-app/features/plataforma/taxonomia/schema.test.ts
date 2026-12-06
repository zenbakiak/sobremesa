import type { Taxonomy, Term } from "@sobremesa/shared";
import { describe, expect, it } from "vitest";
import es from "@/messages/es.json";
import {
  changed,
  parseSynonyms,
  taxonomyBody,
  taxonomySchema,
  taxonomyValues,
  termBody,
  termSchema,
  termValues,
} from "./schema";

const taxonomy = {
  id: "tx1",
  key: "season",
  name: { es: "Temporada", en: "Season" },
  description: "Cuándo se cocina.",
  multiple: true,
  sort: 2,
  hidden: false,
} as unknown as Taxonomy;
const term = {
  id: "t1",
  taxonomy: "tx1",
  key: "invierno",
  name: { es: "Invierno", en: "Winter" },
  parent: "",
  meta: { synonyms: ["frío", "diciembre"], fdc: 3 },
  sort: 0,
  active: true,
} as unknown as Term;

describe("taxonomy form", () => {
  it("asks for a name and caps the description", () => {
    expect(
      taxonomySchema.safeParse({ name: " ", description: "", multiple: false }).error?.issues[0].message,
    ).toBe(es["taxonomyAdmin.nameRequired"]);
    expect(
      taxonomySchema.safeParse({ name: "Región", description: "x".repeat(501), multiple: false }).success,
    ).toBe(false);
  });

  it("starts empty or with the taxonomy's fields, and sends no key nor sort", () => {
    expect(taxonomyValues()).toEqual({ name: "", description: "", multiple: false });
    expect(taxonomyValues(taxonomy)).toEqual({
      name: "Temporada",
      description: "Cuándo se cocina.",
      multiple: true,
    });
    expect(taxonomyBody({ name: "Estación", description: "", multiple: false }, taxonomy)).toEqual({
      name: { es: "Estación", en: "Season" },
      description: "",
      multiple: false,
    });
    expect(taxonomyBody({ name: "Región", description: "", multiple: true })).toEqual({
      name: { es: "Región" },
      description: "",
      multiple: true,
    });
  });
});

describe("term form", () => {
  it("asks for a name", () => {
    expect(termSchema.safeParse({ name: "", synonyms: "" }).success).toBe(false);
  });

  it("reads the synonyms as a comma-separated list", () => {
    expect(parseSynonyms(" frío, ,invierno,frío ,")).toEqual(["frío", "invierno"]);
    expect(parseSynonyms("")).toEqual([]);
    expect(termValues(term)).toEqual({ name: "Invierno", synonyms: "frío, diciembre" });
    expect(termValues({ ...term, meta: null })).toEqual({ name: "Invierno", synonyms: "" });
    expect(termValues()).toEqual({ name: "", synonyms: "" });
  });

  it("creates visible in the taxonomy and updates without either, keeping the other languages and meta keys", () => {
    expect(termBody({ name: "Cuaresma", synonyms: "semana santa" }, "tx1")).toEqual({
      taxonomy: "tx1",
      active: true,
      name: { es: "Cuaresma" },
      meta: { synonyms: ["semana santa"] },
    });
    expect(termBody({ name: "Invierno crudo", synonyms: "helada" }, "tx1", term)).toEqual({
      name: { es: "Invierno crudo", en: "Winter" },
      meta: { synonyms: ["helada"], fdc: 3 },
    });
  });

  it("tells a record that changed elsewhere", () => {
    expect(changed(termValues(term), termValues({ ...term, active: false }))).toBe(false);
    expect(changed(termValues(term), termValues({ ...term, name: { es: "Otro" } }))).toBe(true);
  });
});
