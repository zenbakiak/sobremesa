import { describe, expect, it, vi } from "vitest";
import { edgeCacheControl } from "./cache";
import { guardEdgeCache } from "./edge-guard";

const PUBLIC = "public, max-age=0, s-maxage=600, stale-while-revalidate=60";
const HTML = "text/html; charset=utf-8";

/** A response with the headers the proxy set, whose writeHead records what left. */
function fakeResponse(headers: Record<string, string>) {
  const sent = vi.fn();
  const proto = {
    getHeader(this: { h: Record<string, string> }, name: string) {
      return this.h[name.toLowerCase()];
    },
    setHeader(this: { h: Record<string, string> }, name: string, value: string) {
      this.h[name.toLowerCase()] = value;
    },
    removeHeader(this: { h: Record<string, string> }, name: string) {
      delete this.h[name.toLowerCase()];
    },
    writeHead(this: { h: Record<string, string> }, status: number) {
      sent(status, { ...this.h });
    },
  };
  guardEdgeCache(proto as never);
  const res = Object.assign(Object.create(proto), {
    h: Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])),
  });
  return { res, sent };
}

describe("edgeCacheControl", () => {
  it("keeps a public page public only as a 200, a 304 or a real 404", () => {
    for (const status of [200, 304, 404]) expect(edgeCacheControl(status, PUBLIC, HTML)).toBeNull();
    for (const status of [307, 500, 502, 503])
      expect(edgeCacheControl(status, PUBLIC, HTML)).toBe("private, no-store");
  });

  it("leaves alone a response the proxy didn't make public", () => {
    expect(edgeCacheControl(500, "private, no-cache, no-store, max-age=0, must-revalidate", HTML)).toBeNull();
    expect(edgeCacheControl(500, undefined, HTML)).toBeNull();
  });
});

describe("guardEdgeCache", () => {
  it("turns a public page's RSC payload private even as a 200 (the edge would serve it as the HTML)", () => {
    const { res, sent } = fakeResponse({
      "Cache-Control": PUBLIC,
      "Cache-Tag": "recipes",
      "Content-Type": "text/x-component",
    });
    res.writeHead(200);
    expect(sent).toHaveBeenCalledWith(200, {
      "cache-control": "private, no-store",
      "content-type": "text/x-component",
    });
  });

  it("turns a public page that ends in a 5xx private, without its tags", () => {
    const { res, sent } = fakeResponse({ "Cache-Control": PUBLIC, "Cache-Tag": "recipes" });
    res.writeHead(500);
    expect(sent).toHaveBeenCalledWith(500, { "cache-control": "private, no-store" });
  });

  it("lets a 200 leave as the proxy set it", () => {
    const { res, sent } = fakeResponse({
      "Cache-Control": PUBLIC,
      "Cache-Tag": "recipes",
      "Content-Type": HTML,
    });
    res.writeHead(200);
    expect(sent).toHaveBeenCalledWith(200, {
      "cache-control": PUBLIC,
      "cache-tag": "recipes",
      "content-type": HTML,
    });
  });
});
