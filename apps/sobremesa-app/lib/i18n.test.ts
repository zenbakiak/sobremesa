import { describe, expect, it } from "vitest";
import { label, t, tAround, tn } from "./i18n";

describe("t", () => {
  it("returns the Spanish text for a key", () => {
    expect(t("site.name")).toBe("Sobremesa");
  });

  it("fills placeholders and blanks the ones without a value", () => {
    expect(t("Hola, {name}: {count} recetas{missing}", { name: "Ana", count: 3 })).toBe(
      "Hola, Ana: 3 recetas",
    );
  });

  it("falls back to the key when it is missing", () => {
    expect(t("no.existe")).toBe("no.existe");
  });
});

describe("tAround", () => {
  it("splits the text around the placeholder and fills the others", () => {
    expect(tAround("De {name}, {n} veces", "name", { n: 2 })).toEqual(["De ", ", 2 veces"]);
    expect(tAround("recipe.by", "name")).toEqual(["Compartida por ", ""]);
  });

  it("leaves everything before when the placeholder is missing", () => {
    expect(tAround("Sin nombre", "name")).toEqual(["Sin nombre", ""]);
  });
});

describe("label", () => {
  it("picks the current locale", () => {
    expect(label({ es: "Norte", en: "North" })).toBe("Norte");
  });

  it("falls back to Spanish when the current locale is missing", () => {
    expect(label({ es: "Norte" })).toBe("Norte");
  });

  it("returns an empty string for a missing field", () => {
    expect(label(null)).toBe("");
    expect(label(undefined)).toBe("");
  });
});

describe("tn", () => {
  it("agrees with the number", () => {
    expect(tn("recipes.selected", 1)).toBe("1 elegido");
    expect(tn("recipes.selected", 2)).toBe("2 elegidos");
    expect(tn("recipes.selected", 0)).toBe("0 elegidos");
  });
});
