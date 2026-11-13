import { describe, expect, it } from "vitest";
import type { Recipe } from "@sobremesa/shared";
import { formatMinutes, formatNutrient, recipeTimes } from "./format";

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
