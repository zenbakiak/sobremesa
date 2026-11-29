import { describe, expect, it } from "vitest";
import { parseSavedParams, savedHref } from "./params";

describe("parseSavedParams", () => {
  it("starts on the saved recipes, page 1", () => {
    expect(parseSavedParams({})).toEqual({ tab: "saved", type: "recipes", page: 1 });
  });

  it("reads the tab, the type and the page in Spanish", () => {
    expect(parseSavedParams({ pestana: "corazones", tipo: "recuerdos", pagina: "3" })).toEqual({
      tab: "hearts",
      type: "notes",
      page: 3,
    });
  });

  it("ignores unknown values and pages below 1", () => {
    expect(parseSavedParams({ pestana: "otra", tipo: ["recuerdos", "recetas"], pagina: "0" })).toEqual({
      tab: "saved",
      type: "notes",
      page: 1,
    });
  });
});

describe("savedHref", () => {
  it("leaves the defaults out", () => {
    expect(savedHref({})).toBe("/plataforma/guardados");
    expect(savedHref({ tab: "hearts", type: "notes", page: 2 })).toBe(
      "/plataforma/guardados?pestana=corazones&tipo=recuerdos&pagina=2",
    );
    expect(savedHref({ type: "notes" })).toBe("/plataforma/guardados?tipo=recuerdos");
  });
});
