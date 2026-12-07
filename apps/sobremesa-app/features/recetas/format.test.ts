import { describe, expect, it } from "vitest";
import type { Recipe, Term } from "@sobremesa/shared";
import { formatMinutes, formatNutrient, recipeRegion, recipeSource, recipeTimes } from "./format";

describe("formatMinutes", () => {
  it("writes minutes, hours or both", () => {
    expect(formatMinutes(45)).toBe("45 min");
    expect(formatMinutes(60)).toBe("1 h");
    expect(formatMinutes(90)).toBe("1 h y 30 min");
    expect(formatMinutes(185)).toBe("3 h y 5 min");
  });

  it("is empty without a time", () => {
    expect(formatMinutes(0)).toBe("");
    expect(formatMinutes(-5)).toBe("");
  });
});

const times = (over: Partial<Recipe>) => recipeTimes({ prep_minutes: 0, cook_minutes: 0, ...over });

describe("recipeTimes", () => {
  it("adds preparation and cooking into the total", () => {
    expect(times({ prep_minutes: 45, cook_minutes: 50 })).toEqual([
      { key: "prep", label: "Preparación", value: "45 min" },
      { key: "cook", label: "Cocción", value: "50 min" },
      { key: "total", label: "Tiempo total", value: "1 h y 35 min" },
    ]);
  });

  it("totals a single known time and leaves out the missing one", () => {
    expect(times({ prep_minutes: 20 })).toEqual([
      { key: "prep", label: "Preparación", value: "20 min" },
      { key: "total", label: "Tiempo total", value: "20 min" },
    ]);
    expect(times({ cook_minutes: 90 })).toEqual([
      { key: "cook", label: "Cocción", value: "1 h y 30 min" },
      { key: "total", label: "Tiempo total", value: "1 h y 30 min" },
    ]);
  });

  it("shows nothing, not even a total, without times", () => {
    expect(times({})).toEqual([]);
    expect(times({ prep_minutes: -5 })).toEqual([]);
  });
});

describe("formatNutrient", () => {
  it("adds the unit and rounds to one decimal", () => {
    expect(formatNutrient(637, "kcal")).toBe("637 kcal");
    expect(formatNutrient(13.94, "protein")).toBe("13.9 g");
    expect(formatNutrient(1250, "sodium_mg")).toBe("1,250 mg");
  });

  it("shows a dash when the server has no value", () => {
    expect(formatNutrient(null, "fat")).toBe("—");
    expect(formatNutrient(undefined, "fiber")).toBe("—");
    expect(formatNutrient(0, "sugars")).toBe("0 g");
  });
});

describe("recipeRegion", () => {
  const term = (id: string, es: string, taxonomy: string, parent = "") =>
    ({ id, parent, name: { es }, expand: { taxonomy: { key: taxonomy } } }) as Term;
  const nl = term("nl", "Nuevo León", "region");
  const mty = term("mty", "Montemorelos", "region", "nl");

  it("names the municipality and its state", () => {
    expect(recipeRegion([term("x", "Cuaresma", "season"), mty, nl])).toBe("Montemorelos, Nuevo León");
  });

  it("names only the state without a municipality, or only the municipality without its state", () => {
    expect(recipeRegion([nl])).toBe("Nuevo León");
    expect(recipeRegion([mty])).toBe("Montemorelos");
  });

  it("pairs the municipality with its own state", () => {
    const coah = term("coah", "Coahuila", "region");
    expect(recipeRegion([coah, mty, nl])).toBe("Montemorelos, Nuevo León");
  });

  it("is empty without region terms", () => {
    expect(recipeRegion([term("x", "Cuaresma", "season")])).toBe("");
    expect(recipeRegion(undefined)).toBe("");
  });
});

describe("recipeSource", () => {
  it("keeps a source a person wrote, trimmed", () => {
    expect(recipeSource("  Doña Lupe, Linares, 1960 ")).toBe("Doña Lupe, Linares, 1960");
  });

  it("drops the importer's note and an empty source", () => {
    expect(recipeSource("Importado de receta.docx")).toBe("");
    expect(recipeSource(" Importado de receta.pdf")).toBe("");
    expect(recipeSource("   ")).toBe("");
    expect(recipeSource(undefined)).toBe("");
  });
});
