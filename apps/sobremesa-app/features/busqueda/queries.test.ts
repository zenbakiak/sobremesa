import { QueryClient } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { server } from "@/lib/test/msw";
import {
  getIngredientOptions,
  searchApiQuery,
  searchRecipes,
  suggestionsQuery,
  toSearchResult,
} from "./queries";
import type { SearchState } from "./params";

const empty: SearchState = { q: "", refs: [], ingredients: [], difficulty: "", page: 1 };
const recipe = { id: "r1", slug: "glorias", title: "Glorias de Linares", expand: { terms: [] } };

describe("searchApiQuery", () => {
  it("sends only what was asked, with terms and ingredients as one comma-separated value", () => {
    expect(searchApiQuery(empty)).toEqual({ page: 1, perPage: 24 });
    expect(
      searchApiQuery({
        q: "pan",
        refs: ["dish_type:soup", "dish_type:stew"],
        ingredients: ["huevo", "papa"],
        difficulty: "easy",
        page: 2,
      }),
    ).toEqual({
      q: "pan",
      terms: "dish_type:soup,dish_type:stew",
      ingredients: "huevo,papa",
      difficulty: "easy",
      page: 2,
      perPage: 24,
    });
  });
});

describe("toSearchResult", () => {
  it("keeps the items, page and whether there is more", () => {
    expect(toSearchResult({ page: 2, perPage: 24, hasMore: true, items: [recipe] })).toEqual({
      items: [recipe],
      page: 2,
      hasMore: true,
    });
  });

  it("rejects anything that is not a search page", () => {
    for (const bad of [null, "x", {}, { items: [], page: 1 }, { items: {}, page: 1, hasMore: false }])
      expect(() => toSearchResult(bad)).toThrow(/unexpected response/);
  });
});

describe("searchRecipes", () => {
  afterEach(() => vi.restoreAllMocks());

  it("calls GET /api/sobremesa/search with the state of the URL", async () => {
    let params: URLSearchParams | undefined;
    server.use(
      http.get("*/api/sobremesa/search", ({ request }) => {
        params = new URL(request.url).searchParams;
        return HttpResponse.json({ page: 1, perPage: 24, hasMore: false, items: [recipe] });
      }),
    );
    const res = await searchRecipes({
      ...empty,
      q: "glorias",
      refs: ["region:sur_nl", "season:cuaresma_mx"],
    });
    expect(res).toEqual({ items: [recipe], page: 1, hasMore: false });
    expect(params?.get("q")).toBe("glorias");
    expect(params?.getAll("terms")).toEqual(["region:sur_nl,season:cuaresma_mx"]);
    expect(params?.get("perPage")).toBe("24");
  });

  it("returns null and logs when the API fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(http.get("*/api/sobremesa/search", () => HttpResponse.json({}, { status: 500 })));
    expect(await searchRecipes(empty)).toBeNull();
    expect(log).toHaveBeenCalledWith("search: could not search recipes", expect.anything());
  });
});

describe("getIngredientOptions", () => {
  afterEach(() => vi.restoreAllMocks());

  it("lists the catalog by Spanish name", async () => {
    let fields: string | null = null;
    server.use(
      http.get("*/api/collections/ingredients/records", ({ request }) => {
        fields = new URL(request.url).searchParams.get("fields");
        return HttpResponse.json({
          page: 1,
          perPage: 1000,
          totalItems: 2,
          totalPages: 1,
          items: [
            { key: "papa", name: { es: "Papa", en: "Potato" } },
            { key: "ajo", name: { es: "Ajo" } },
          ],
        });
      }),
    );
    expect(await getIngredientOptions()).toEqual([
      { key: "ajo", name: "Ajo" },
      { key: "papa", name: "Papa" },
    ]);
    expect(fields).toBe("key,name");
  });

  it("returns no options when PocketBase fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(
      http.get("*/api/collections/ingredients/records", () => HttpResponse.json({}, { status: 500 })),
    );
    expect(await getIngredientOptions()).toEqual([]);
  });
});

describe("suggestionsQuery", () => {
  function capture() {
    const seen: URLSearchParams[] = [];
    server.use(
      http.get("*/api/collections/recipes/records", ({ request }) => {
        seen.push(new URL(request.url).searchParams);
        return HttpResponse.json({ page: 1, perPage: 5, totalItems: 1, totalPages: 1, items: [recipe] });
      }),
    );
    return seen;
  }

  it("asks for published recipes whose title contains the text, escaped by pb.filter", async () => {
    const seen = capture();
    const items = await new QueryClient().fetchQuery(suggestionsQuery('pan" || status != "x'));
    expect(items).toEqual([recipe]);
    expect(seen[0].get("filter")).toBe('status = "published" && title ~ "pan\\" || status != \\"x"');
    expect(seen[0].get("perPage")).toBe("5");
    expect(seen[0].get("sort")).toBe("-published_at");
    expect(seen[0].get("fields")).toBe("id,slug,title");
  });

  it("asks for the newest published recipes without text", async () => {
    const seen = capture();
    await new QueryClient().fetchQuery(suggestionsQuery(""));
    expect(seen[0].get("filter")).toBe('status = "published"');
  });

  it("keys the cache by text", () => {
    expect(suggestionsQuery("pan").queryKey).toEqual(["recipes", "suggestions", "pan"]);
  });
});
