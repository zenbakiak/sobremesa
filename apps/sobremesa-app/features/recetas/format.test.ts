import { describe, expect, it } from "vitest";
import type { Recipe } from "@sobremesa/shared";
import {
  difficultyChip,
  formatMinutes,
  formatNutrient,
  groupIngredients,
  lineNote,
  recipeTimes,
} from "./format";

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
      { label: "Preparación", value: "45 min" },
      { label: "Cocción", value: "50 min" },
      { label: "Tiempo total", value: "1 h y 35 min" },
    ]);
  });

  it("totals a single known time and leaves out the missing one", () => {
    expect(times({ prep_minutes: 20 })).toEqual([
      { label: "Preparación", value: "20 min" },
      { label: "Tiempo total", value: "20 min" },
    ]);
    expect(times({ cook_minutes: 90 })).toEqual([
      { label: "Cocción", value: "1 h y 30 min" },
      { label: "Tiempo total", value: "1 h y 30 min" },
    ]);
  });

  it("shows nothing, not even a total, without times", () => {
    expect(times({})).toEqual([]);
    expect(times({ prep_minutes: -5 })).toEqual([]);
  });
});

describe("difficultyChip", () => {
  it("names each difficulty for the chip", () => {
    expect(difficultyChip("easy")).toBe("Dificultad Fácil");
    expect(difficultyChip("intermediate")).toBe("Dificultad Intermedia");
    expect(difficultyChip("advanced")).toBe("Dificultad Avanzada");
  });

  it("is empty when the recipe has no difficulty", () => {
    expect(difficultyChip("")).toBe("");
  });
});

describe("groupIngredients", () => {
  it("groups lines in order of first appearance, ungrouped first, keeping the text as written", () => {
    const lines = [
      { group: "Masa", text: "500 g de harina" },
      { text: "Sal al gusto" },
      { group: "Relleno", text: "1 taza de nata" },
      { group: "Masa ", text: "2 huevos" },
      { group: "  ", text: "Agua" },
    ];
    expect(groupIngredients(lines)).toEqual([
      { name: "", lines: [{ text: "Sal al gusto" }, { group: "  ", text: "Agua" }] },
      {
        name: "Masa",
        lines: [
          { group: "Masa", text: "500 g de harina" },
          { group: "Masa ", text: "2 huevos" },
        ],
      },
      { name: "Relleno", lines: [{ group: "Relleno", text: "1 taza de nata" }] },
    ]);
  });

  it("has no groups without lines", () => {
    expect(groupIngredients(null)).toEqual([]);
    expect(groupIngredients([])).toEqual([]);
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

describe("lineNote", () => {
  it("is the note when the text does not say it", () => {
    expect(lineNote({ text: "2 chiles poblanos", note: "asados y pelados" })).toBe("asados y pelados");
  });

  it("is empty when the text already has it, ignoring case, accents and spaces", () => {
    expect(lineNote({ text: "Perejil al gusto", note: "al gusto" })).toBe("");
    expect(lineNote({ text: "Sal AL  GUSTO", note: " Al gústo " })).toBe("");
    expect(lineNote({ text: "1 taza de nata" })).toBe("");
  });
});
