import { describe, expect, it } from "vitest";
import type { Recipe } from "@sobremesa/shared";
import { formatMinutes, formatNutrient, groupIngredients, lineNote, recipeFacts } from "./format";

describe("formatMinutes", () => {
  it("writes minutes, hours or both", () => {
    expect(formatMinutes(45)).toBe("45 min");
    expect(formatMinutes(60)).toBe("1 h");
    expect(formatMinutes(90)).toBe("1 h 30 min");
    expect(formatMinutes(185)).toBe("3 h 5 min");
  });

  it("is empty without a time", () => {
    expect(formatMinutes(0)).toBe("");
    expect(formatMinutes(-5)).toBe("");
  });
});

const facts = (over: Partial<Recipe>) =>
  recipeFacts({ prep_minutes: 0, cook_minutes: 0, servings: 0, yield: "", difficulty: "", ...over });

describe("recipeFacts", () => {
  it("lists the known times, servings, yield and difficulty", () => {
    expect(
      facts({
        prep_minutes: 20,
        cook_minutes: 70,
        servings: 6,
        yield: "12 gorditas",
        difficulty: "intermediate",
      }),
    ).toEqual([
      { label: "Preparación", value: "20 min" },
      { label: "Cocción", value: "1 h 10 min" },
      { label: "Tiempo total", value: "1 h 30 min" },
      { label: "Porciones", value: "6" },
      { label: "Rinde", value: "12 gorditas" },
      { label: "Dificultad", value: "Intermedio" },
    ]);
  });

  it("leaves out what is missing, and the total when only one time is known", () => {
    expect(facts({ cook_minutes: 30, difficulty: "easy" })).toEqual([
      { label: "Cocción", value: "30 min" },
      { label: "Dificultad", value: "Fácil" },
    ]);
    expect(facts({})).toEqual([]);
  });
});

describe("groupIngredients", () => {
  it("groups lines in order of first appearance, ungrouped first, keeping the text as written", () => {
    const lines = [
      { group: "Masa", text: "500 g de harina" },
      { text: "Sal al gusto" },
      { group: "Relleno", text: "1 taza de nata" },
      { group: "Masa ", text: "2 huevos" },
    ];
    expect(groupIngredients(lines)).toEqual([
      { name: "", lines: [{ text: "Sal al gusto" }] },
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
