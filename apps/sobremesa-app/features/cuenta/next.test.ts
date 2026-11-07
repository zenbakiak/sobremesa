import { describe, expect, it } from "vitest";
import { authHref, noSessionRedirect, safeNext } from "./next";

describe("safeNext", () => {
  it("keeps paths of this site, with their query", () => {
    expect(safeNext("/cuenta/perfil")).toBe("/cuenta/perfil");
    expect(safeNext("/buscar?q=cabrito")).toBe("/buscar?q=cabrito");
    expect(safeNext("/buscar?q=pozole#x")).toBe("/buscar?q=pozole#x");
    expect(safeNext(["/recetas", "/otra"])).toBe("/recetas");
  });

  it("falls back to the home page for anything that could leave the site", () => {
    for (const next of unsafeCases) expect(safeNext(next)).toBe("/");
  });

  it("returns a value that is itself safe: stable on a second pass and never protocol-relative", () => {
    for (const next of [...safeCases, ...unsafeCases]) {
      const once = safeNext(next);
      expect(safeNext(once)).toBe(once);
      expect(once.startsWith("//")).toBe(false);
    }
  });
});

const safeCases = ["/cuenta/perfil", "/buscar?q=cabrito", "/buscar?q=pozole#x", "/recetas/../cuenta/perfil"];

const unsafeCases = [
  undefined,
  null,
  "",
  "cuenta",
  "https://evil.example",
  "//evil.example",
  "/\\evil.example",
  " //evil.example",
  "javascript:alert(1)",
  // Browsers drop tabs and newlines from URLs: these would become "//evil.example".
  "/\t/evil.example",
  "/\n/evil.example",
  "/\r/evil.example",
  "/%09/evil.example",
  "/%5Cevil.example",
  "/%E0%A4%A",
  // Resolving dot segments can leave "//" at the start.
  "/.//evil.example",
  "/./%2F/evil.example",
  "/..//evil.example",
  "/a/..//evil.example",
  "/%2E//evil.example",
];

describe("authHref", () => {
  it("encodes the path to come back to", () => {
    expect(authHref("/entrar", "/cuenta/perfil")).toBe("/entrar?next=%2Fcuenta%2Fperfil");
    expect(authHref("/registro", "/buscar?q=pan")).toBe("/registro?next=%2Fbuscar%3Fq%3Dpan");
  });

  it("leaves it out when coming back to the home page", () => {
    expect(authHref("/entrar", "/")).toBe("/entrar");
  });
});

describe("noSessionRedirect", () => {
  it("sends a visitor to sign in and back", () => {
    expect(noSessionRedirect(false, "/cuenta/perfil")).toBe("/entrar?next=%2Fcuenta%2Fperfil");
  });

  it("sends someone who just signed out home", () => {
    expect(noSessionRedirect(true, "/cuenta/perfil")).toBe("/");
  });
});
