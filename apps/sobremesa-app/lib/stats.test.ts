import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { formatCount, noteTarget, recipeTarget, track, visitorId, visitorStore } from "./stats";
import { server } from "./test/msw";

describe("targets", () => {
  it("match the server's names", () => {
    expect(recipeTarget({ id: "abc" })).toBe("recipes/abc");
    expect(recipeTarget({ id: "abc" }, "foto_x1.jpg")).toBe("recipes/abc/foto_x1.jpg");
    expect(noteTarget({ id: "n1" })).toBe("notes/n1");
  });
});

describe("visitorId", () => {
  it("is created once and replaced when invalid", () => {
    const data = new Map<string, string>();
    const store = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
    };
    let n = 0;
    const random = () => `visitor-0000000000000${++n}`;
    const first = visitorId(store, random);
    expect(visitorId(store, random)).toBe(first);
    data.set("sobremesa.visitor", "<script>");
    expect(visitorId(store, random)).not.toBe("<script>");
  });
});

describe("without localStorage (cookies blocked)", () => {
  afterEach(() => vi.restoreAllMocks());

  const deny = () =>
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });

  it("keeps the visitor id in memory for the rest of the visit", () => {
    expect(visitorStore()).toBe(window.localStorage);
    deny();
    const first = visitorId(visitorStore());
    expect(first).toMatch(/^[\w-]{16,64}$/);
    expect(visitorId(visitorStore())).toBe(first);
  });

  it("still records events, with a visitor id", async () => {
    deny();
    const visitor = new Promise<string | null>((resolve) =>
      server.use(
        http.post("*/api/sobremesa/track", ({ request }) => {
          resolve(request.headers.get("X-Visitor"));
          return new HttpResponse(null, { status: 204 });
        }),
      ),
    );
    expect(() => track("view", ["recipes/r1"])).not.toThrow();
    expect(await visitor).toMatch(/^[\w-]{16,64}$/);
  });
});

describe("formatCount", () => {
  it.each([
    [0, "0"],
    [7, "7"],
    [999, "999"],
    [1000, "1k"],
    [1050, "1k"],
    [1500, "1.5k"],
    [1999, "1.9k"],
    [10_000, "10k"],
    [999_999, "999.9k"],
    [1_000_000, "1M"],
    [1_250_000, "1.2M"],
    [999_999_999, "999.9M"],
    [1_000_000_000, "1B"],
    [2_500_000_000, "2.5B"],
  ])("%d → %s", (n, text) => expect(formatCount(n)).toBe(text));
});
