import { describe, expect, it } from "vitest";
import { label, t } from "./i18n";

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
