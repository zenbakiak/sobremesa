import { describe, expect, it } from "vitest";
import { nextSort, parseRecipeParams, parseUserParams, recipesHref, usersHref } from "./params";

describe("admin table params", () => {
  it("reads the recipe filters from the URL and writes them back", () => {
    const s = parseRecipeParams({
      q: " cabrito ",
      estado: "publicada",
      autor: "u1",
      taxonomia: "tx",
      valores: "a,b",
      orden: "-views",
      pagina: "3",
    });
    expect(s).toEqual({
      q: "cabrito",
      status: "published",
      author: "u1",
      taxonomy: "tx",
      terms: ["a", "b"],
      sort: "-views",
      page: 3,
    });
    expect(recipesHref(s)).toBe(
      "/plataforma/administracion/recetas?q=cabrito&estado=publicada&autor=u1&taxonomia=tx&valores=a%2Cb&orden=-views&pagina=3",
    );
  });

  it("drops unknown values and the first page", () => {
    const s = parseRecipeParams({ estado: "borrada", orden: "price", pagina: "x" });
    expect(s).toMatchObject({ status: "", sort: "", page: 1, terms: [] });
    expect(recipesHref(s)).toBe("/plataforma/administracion/recetas");
    // A page below 1 is the first one, not a page the server can't have.
    expect(parseRecipeParams({ pagina: "0" }).page).toBe(1);
    expect(parseUserParams({ pagina: "-2" }).page).toBe(1);
  });

  it("reads the people filters", () => {
    const s = parseUserParams({ q: "ana", rol: "editor", estado: "suspendida", orden: "name", pagina: "2" });
    expect(s).toEqual({ q: "ana", role: "editor", status: "suspended", sort: "name", page: 2 });
    expect(usersHref(s)).toBe(
      "/plataforma/administracion/usuarios?q=ana&rol=editor&estado=suspendida&orden=name&pagina=2",
    );
    expect(parseUserParams({ rol: "root", estado: "x" })).toMatchObject({ role: "", status: "" });
  });

  it("cycles a column's sort: ascending, descending, default", () => {
    expect(nextSort("", "title")).toBe("title");
    expect(nextSort("title", "title")).toBe("-title");
    expect(nextSort("-title", "title")).toBe("");
    expect(nextSort("-views", "title")).toBe("title");
  });
});
