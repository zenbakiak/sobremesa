import { afterEach, describe, expect, it, vi } from "vitest";
import { authorTags, cacheMode, pageCacheHeaders, publicRead } from "./cache";

const PUBLIC = "public, max-age=0, s-maxage=600, stale-while-revalidate=60";
const PRIVATE = { "Cache-Control": "private, no-store" };
const EDGE = { cache: true, edge: true };
const on = (path: string, method = "GET") => pageCacheHeaders(path, method, EDGE);

describe("pageCacheHeaders", () => {
  it("sends nothing with the cache off: Next's own headers apply, never s-maxage", () => {
    const off = { cache: false, edge: false };
    expect(pageCacheHeaders("/recetas/mole", "GET", off)).toEqual({});
    expect(pageCacheHeaders("/plataforma/recetas", "GET", off)).toEqual({});
  });

  it("without a zone to purge, keeps public pages off the edge but private pages still private", () => {
    const originOnly = { cache: true, edge: false };
    expect(pageCacheHeaders("/recetas/mole", "GET", originOnly)).toEqual({});
    expect(pageCacheHeaders("/", "GET", originOnly)).toEqual({});
    expect(pageCacheHeaders("/plataforma/recetas", "GET", originOnly)).toEqual(PRIVATE);
  });

  it("lets the edge keep the public pages, tagged so a save purges them", () => {
    expect(on("/")).toEqual({ "Cache-Control": PUBLIC, "Cache-Tag": "recipes,slides,taxonomy,notes" });
    expect(on("/recetas")).toEqual({ "Cache-Control": PUBLIC, "Cache-Tag": "recipes,taxonomy" });
    expect(on("/recetas/cabrito-al-pastor")["Cache-Tag"]).toBe("recipes,taxonomy,notes,media");
    expect(on("/recetas/cabrito/memorias")["Cache-Tag"]).toBe("recipes,notes,media");
    expect(on("/memorias")["Cache-Tag"]).toBe("notes,media");
    expect(on("/memorias/la-olla")["Cache-Tag"]).toBe("notes,media");
    expect(on("/preguntas-frecuentes")["Cache-Tag"]).toBe("faq");
    expect(on("/grafo")["Cache-Tag"]).toBe("recipes,taxonomy,notes");
    expect(on("/buscar", "HEAD")["Cache-Tag"]).toBe("recipes,taxonomy");
    expect(on("/nosotrxs")).toEqual({ "Cache-Control": PUBLIC });
    expect(on("/aviso-de-privacidad")["Cache-Tag"]).toBe("legal");
    expect(on("/terminos-y-condiciones")["Cache-Tag"]).toBe("legal");
  });

  it("tags a profile's pages with its person", () => {
    for (const path of [
      "/perfil/u1aaaaaaaaaaaaa",
      "/perfil/u1aaaaaaaaaaaaa/mis-recetas",
      "/perfil/u1aaaaaaaaaaaaa/memorias",
      "/perfil/u1aaaaaaaaaaaaa/favoritos",
    ])
      expect(on(path)).toEqual({
        "Cache-Control": PUBLIC,
        "Cache-Tag": "profile:u1aaaaaaaaaaaaa,recipes,notes,media",
      });
  });

  it("puts only a PocketBase id in a profile's tag, never decoded, so a bad address can't break or forge it", () => {
    const rest = { "Cache-Control": PUBLIC, "Cache-Tag": "recipes,notes,media" };
    expect(on("/perfil/%E0%A4%A")).toEqual(rest); // a broken escape: decoding it would throw
    expect(on("/perfil/a%0D%0AX-Evil:%201")).toEqual(rest); // a CR/LF: decoded, it would break the header
    expect(on("/perfil/a%2Cfaq")).toEqual(rest); // a comma: decoded, it would add a tag
    expect(on("/perfil/ABCDEFGHIJKLMNO")).toEqual(rest);
  });

  it("keeps every other page private: account, platform, moderation, paste, sign-in, links with tokens", () => {
    for (const path of [
      "/cuenta/perfil",
      "/cuenta/configuracion",
      "/plataforma/recetas",
      "/plataforma/moderacion/recetas/r1",
      "/plataforma/recetas/mole/memorias/new",
      "/entrar",
      "/registro",
      "/restablecer",
      "/verificar",
      "/correos/baja",
      "/cuenta/baja",
      "/recetas/mole/otra/cosa",
      "/perfil/u1/ajustes",
    ])
      expect(on(path), path).toEqual(PRIVATE);
  });

  it("never lets the edge keep the answer to a POST, even on a public page", () => {
    expect(on("/recetas/mole", "POST")).toEqual(PRIVATE);
  });
});

describe("cacheMode", () => {
  it("turns the edge on only with the cache on and a Cloudflare zone", () => {
    expect(cacheMode({ ENABLE_CACHE: "true", CLOUDFLARE_ZONE_ID: "z1" })).toEqual({
      cache: true,
      edge: true,
    });
    expect(cacheMode({ ENABLE_CACHE: "true", CLOUDFLARE_ZONE_ID: " " })).toEqual({
      cache: true,
      edge: false,
    });
    expect(cacheMode({ ENABLE_CACHE: "true" })).toEqual({ cache: true, edge: false });
    expect(cacheMode({ ENABLE_CACHE: "false", CLOUDFLARE_ZONE_ID: "z1" })).toEqual({
      cache: false,
      edge: false,
    });
  });
});

describe("authorTags", () => {
  it("tags each author once and skips records without one", () => {
    expect(authorTags([{ author: "u1" }, { author: "u2" }, { author: "u1" }, { author: "" }, {}])).toEqual([
      "profile:u1",
      "profile:u2",
    ]);
  });
});

describe("publicRead", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });
  const failing = () => Promise.reject(new Error("PocketBase down"));

  it("degrades with the edge off: logs and gives the fallback, as before PRD-22", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await publicRead(failing, [], "home: could not", "x")).toEqual([]);
    expect(log).toHaveBeenCalledWith("home: could not", "x", expect.any(Error));
    vi.stubEnv("ENABLE_CACHE", "true"); // the cache without a zone: the edge is still off
    expect(await publicRead(failing, null, "again")).toBeNull();
  });

  it("throws with the edge on", async () => {
    vi.stubEnv("ENABLE_CACHE", "true");
    vi.stubEnv("CLOUDFLARE_ZONE_ID", "z1");
    await expect(publicRead(failing, [], "never logged")).rejects.toThrow("PocketBase down");
  });

  it("returns what the read gives when it works", async () => {
    expect(await publicRead(() => Promise.resolve(7), 0)).toBe(7);
  });
});
