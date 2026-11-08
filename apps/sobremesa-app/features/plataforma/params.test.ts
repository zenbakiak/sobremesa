import { describe, expect, it } from "vitest";
import { listHref, parseListParams } from "./params";

describe("parseListParams", () => {
  it("reads the search, the status and the page", () => {
    expect(parseListParams({ q: "  tamales ", estado: "en-revision", pagina: "3" })).toEqual({
      q: "tamales",
      status: "in_review",
      page: 3,
    });
  });

  it("falls back to everything, page 1, for missing or unknown values", () => {
    expect(parseListParams({})).toEqual({ q: "", status: "", page: 1 });
    expect(parseListParams({ estado: "draft", pagina: "0" })).toEqual({ q: "", status: "", page: 1 });
    expect(parseListParams({ estado: ["archivada", "publicada"], pagina: "-2" })).toEqual({
      q: "",
      status: "archived",
      page: 1,
    });
  });
});

describe("listHref", () => {
  const base = "/plataforma/recetas";

  it("leaves out empty values and page 1", () => {
    expect(listHref(base, {})).toBe(base);
    expect(listHref(base, { q: "", status: "", page: 1 })).toBe(base);
  });

  it("writes every value, the status in Spanish", () => {
    expect(listHref(base, { q: "pan de elote", status: "published", page: 2 })).toBe(
      "/plataforma/recetas?q=pan+de+elote&estado=publicada&pagina=2",
    );
  });

  it("round-trips through parseListParams", () => {
    const state = { q: "café", status: "draft" as const, page: 4 };
    const qs = new URLSearchParams(listHref(base, state).split("?")[1]);
    expect(parseListParams(Object.fromEntries(qs))).toEqual(state);
  });
});
