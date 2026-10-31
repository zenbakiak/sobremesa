import { afterEach, describe, expect, it, vi } from "vitest";
import { RECENT_LIMIT, addRecent, browserStore, matchRecent, readRecent, removeRecent } from "./recent";

const KEY = "sobremesa.recentSearches";

function store(initial?: string) {
  const data = new Map<string, string>(initial === undefined ? [] : [[KEY, initial]]);
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    raw: () => data.get(KEY),
  };
}

describe("recent searches", () => {
  it("starts empty", () => {
    expect(readRecent(store())).toEqual([]);
  });

  it("puts the newest first and keeps five", () => {
    const s = store();
    for (const q of ["uno", "dos", "tres", "cuatro", "cinco", "seis"]) addRecent(s, q);
    expect(readRecent(s)).toEqual(["seis", "cinco", "cuatro", "tres", "dos"]);
    expect(readRecent(s)).toHaveLength(RECENT_LIMIT);
  });

  it("moves a repeated search to the front instead of duplicating it, ignoring case and accents", () => {
    const s = store();
    addRecent(s, "Pozole rojo");
    addRecent(s, "tamales");
    expect(addRecent(s, "  pozolé ROJO ")).toEqual(["pozolé ROJO", "tamales"]);
  });

  it("ignores blank searches", () => {
    const s = store();
    addRecent(s, "tamales");
    expect(addRecent(s, "   ")).toEqual(["tamales"]);
  });

  it("removes one search", () => {
    const s = store();
    addRecent(s, "uno");
    addRecent(s, "dos");
    expect(removeRecent(s, "uno")).toEqual(["dos"]);
    expect(JSON.parse(s.raw() ?? "")).toEqual(["dos"]);
  });

  it("reads corrupt storage as no searches and recovers on the next one", () => {
    for (const bad of ["{no es json", '{"a":1}', "42", "null", '[1, null, "", "ok"]']) {
      const s = store(bad);
      expect(() => readRecent(s)).not.toThrow();
      expect(addRecent(s, "nueva")).toEqual(bad.includes('"ok"') ? ["nueva", "ok"] : ["nueva"]);
    }
  });

  it("filters by what is typed, without case or accents", () => {
    const list = ["Pozole rojo", "Chilaquiles verdes", "Pan de muerto"];
    expect(matchRecent(list, "")).toEqual(list);
    expect(matchRecent(list, "  POZÓLE ")).toEqual(["Pozole rojo"]);
    expect(matchRecent(list, "e")).toEqual(list);
    expect(matchRecent(list, "zz")).toEqual([]);
  });
});

describe("unavailable storage", () => {
  afterEach(() => vi.restoreAllMocks());

  const fail = (name: string) => () => {
    throw new DOMException("no", name);
  };

  it("is null when the browser denies localStorage", () => {
    expect(browserStore()).toBe(window.localStorage);
    vi.spyOn(window, "localStorage", "get").mockImplementation(fail("SecurityError"));
    expect(browserStore()).toBeNull();
  });

  it("without a store remembers nothing and does not throw", () => {
    expect(readRecent(null)).toEqual([]);
    expect(addRecent(null, "pozole")).toEqual(["pozole"]);
    expect(removeRecent(null, "pozole")).toEqual([]);
  });

  it("survives a store whose reads and writes throw (denied, or the quota is full)", () => {
    const denied = { getItem: fail("SecurityError"), setItem: fail("SecurityError") };
    expect(readRecent(denied)).toEqual([]);
    expect(addRecent(denied, "pozole")).toEqual(["pozole"]);

    const full = { getItem: () => JSON.stringify(["tamales"]), setItem: fail("QuotaExceededError") };
    expect(addRecent(full, "pozole")).toEqual(["pozole", "tamales"]);
    expect(removeRecent(full, "tamales")).toEqual([]);
  });
});
