import { describe, expect, it } from "vitest";
import { initials, parsePage, sectionHref } from "./params";

describe("parsePage", () => {
  it("reads a positive page", () => {
    expect(parsePage({ page: "2" })).toBe(2);
    expect(parsePage({ page: ["3", "4"] })).toBe(3);
  });

  it("falls back to 1 for anything else", () => {
    for (const page of [undefined, "", "0", "-2", "2.5", "dos", "1e3"]) expect(parsePage({ page })).toBe(1);
  });
});

describe("sectionHref", () => {
  it("puts each section under the profile, page 1 without the parameter", () => {
    expect(sectionHref("u1", "recipes")).toBe("/perfil/u1");
    expect(sectionHref("u1", "memories", 1)).toBe("/perfil/u1/memorias");
    expect(sectionHref("u1", "favorites", 3)).toBe("/perfil/u1/favoritos?page=3");
    expect(sectionHref("u1", "recipes", 2)).toBe("/perfil/u1?page=2");
  });
});

describe("initials", () => {
  it("takes the first letter of a one-word name", () => {
    expect(initials("mariana")).toBe("M");
  });

  it("takes the first and the last word of a longer name", () => {
    expect(initials("Mariana Ortega")).toBe("MO");
    expect(initials("  ángela de la  Garza ")).toBe("ÁG");
  });

  it("gives nothing without a name", () => {
    expect(initials("")).toBe("");
    expect(initials("   ")).toBe("");
  });
});
