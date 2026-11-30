import { describe, expect, it } from "vitest";
import { sortedQuery } from "./query-string";

describe("sortedQuery", () => {
  it("gives the same string for the address and for the searchParams of the page", () => {
    const address = new URLSearchParams("terms=region%3Ajalisco&page=2&terms=season%3Acuaresma_mx");
    const rendered = { page: "2", terms: ["region:jalisco", "season:cuaresma_mx"] };
    expect(sortedQuery(address)).toBe(sortedQuery(rendered));
  });

  it("tells two filters apart", () => {
    expect(sortedQuery(new URLSearchParams("tipo=frases"))).not.toBe(sortedQuery({ tipo: "poemas" }));
    expect(sortedQuery(new URLSearchParams("tipo=frases"))).not.toBe(sortedQuery({}));
  });

  it("leaves out the keys without a value", () => {
    expect(sortedQuery({ tipo: undefined })).toBe("");
  });
});
