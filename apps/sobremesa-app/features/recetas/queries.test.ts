import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { server } from "@/lib/test/msw";
import {
  getLatestRecipes,
  getRecipe,
  getRecipeList,
  getVariants,
  latestRecipesQuery,
  publishedWithTerms,
  recipeListQuery,
} from "./queries";

const list = "*/api/collections/recipes/records";

describe("latestRecipesQuery", () => {
  it("asks for the seven newest published recipes with author and terms", () => {
    expect(latestRecipesQuery()).toEqual({
      page: 1,
      perPage: 7,
      options: { filter: 'status = "published"', sort: "-published_at", expand: "author,terms" },
    });
  });
});

describe("getLatestRecipes", () => {
  afterEach(() => vi.restoreAllMocks());

  it("sends the published filter, order and limit to PocketBase", async () => {
    let params: URLSearchParams | undefined;
    server.use(
      http.get(list, ({ request }) => {
        params = new URL(request.url).searchParams;
        return HttpResponse.json({
          page: 1,
          perPage: 7,
          totalItems: 1,
          totalPages: 1,
          items: [{ id: "r1" }],
        });
      }),
    );
    expect(await getLatestRecipes()).toEqual([{ id: "r1" }]);
    expect(params?.get("filter")).toBe('status = "published"');
    expect(params?.get("sort")).toBe("-published_at");
    expect(params?.get("perPage")).toBe("7");
    expect(params?.get("expand")).toBe("author,terms");
  });

  it("returns no recipes and logs when PocketBase fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(http.get(list, () => HttpResponse.json({ message: "boom" }, { status: 500 })));
    expect(await getLatestRecipes()).toEqual([]);
    expect(log).toHaveBeenCalledWith("home: could not list the latest recipes", expect.anything());
  });
});

const page = (items: unknown[], over: object = {}) => ({
  page: 1,
  perPage: 24,
  totalItems: items.length,
  totalPages: 1,
  items,
  ...over,
});

describe("publishedWithTerms", () => {
  it("only lists published recipes", () => {
    expect(publishedWithTerms([])).toBe('status = "published"');
  });

  it("requires every term with one `terms ~` per term joined by &&", () => {
    expect(publishedWithTerms(["t1", "t2"])).toBe('status = "published" && terms ~ "t1" && terms ~ "t2"');
  });

  it("quotes the ids so they can't change the filter", () => {
    expect(publishedWithTerms(['x" || status != "'])).toBe(
      'status = "published" && terms ~ "x\\" || status != \\""',
    );
  });
});

describe("recipeListQuery", () => {
  it("asks for 24 recipes of the page, newest first, with author and terms", () => {
    expect(recipeListQuery({ page: 3, termIds: ["t1"] })).toEqual({
      page: 3,
      perPage: 24,
      options: {
        filter: 'status = "published" && terms ~ "t1"',
        sort: "-published_at,-created",
        expand: "author,terms",
      },
    });
  });
});

describe("getRecipeList", () => {
  afterEach(() => vi.restoreAllMocks());

  it("sends the page and the AND filter and returns the page", async () => {
    let params: URLSearchParams | undefined;
    server.use(
      http.get(list, ({ request }) => {
        params = new URL(request.url).searchParams;
        return HttpResponse.json(page([{ id: "r1" }], { page: 2, totalPages: 3, totalItems: 49 }));
      }),
    );
    expect(await getRecipeList({ page: 2, termIds: ["a", "b"] })).toEqual({
      items: [{ id: "r1" }],
      page: 2,
      totalPages: 3,
      totalItems: 49,
    });
    expect(params?.get("page")).toBe("2");
    expect(params?.get("perPage")).toBe("24");
    expect(params?.get("filter")).toBe('status = "published" && terms ~ "a" && terms ~ "b"');
  });

  it("returns an empty page and logs when PocketBase fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(http.get(list, () => HttpResponse.json({ message: "boom" }, { status: 500 })));
    expect(await getRecipeList({ page: 1, termIds: [] })).toEqual({
      items: [],
      page: 1,
      totalPages: 0,
      totalItems: 0,
    });
    expect(log).toHaveBeenCalledWith("recipes: could not list recipes", expect.anything());
  });
});

describe("getRecipe", () => {
  afterEach(() => vi.restoreAllMocks());

  it("asks for the published recipe with that slug, with author and terms with their taxonomy", async () => {
    let params: URLSearchParams | undefined;
    server.use(
      http.get(list, ({ request }) => {
        params = new URL(request.url).searchParams;
        return HttpResponse.json(page([{ id: "r1", slug: "glorias" }]));
      }),
    );
    expect(await getRecipe("glorias")).toEqual({ id: "r1", slug: "glorias" });
    expect(params?.get("filter")).toBe('slug = "glorias" && status = "published"');
    expect(params?.get("expand")).toBe("author,terms,terms.taxonomy");
  });

  it("is null when no published recipe has the slug", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(http.get(list, () => HttpResponse.json(page([]))));
    expect(await getRecipe("e2e-borrador")).toBeNull();
    expect(log).not.toHaveBeenCalled();
  });

  it("is null and logs when PocketBase fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(http.get(list, () => HttpResponse.json({ message: "boom" }, { status: 500 })));
    expect(await getRecipe("caida")).toBeNull();
    expect(log).toHaveBeenCalledWith("recipes: could not load", "caida", expect.anything());
  });
});

describe("getVariants", () => {
  afterEach(() => vi.restoreAllMocks());

  it("asks for the published parent and children of the recipe", async () => {
    let filter: string | null | undefined;
    server.use(
      http.get(list, ({ request }) => {
        filter = new URL(request.url).searchParams.get("filter");
        return HttpResponse.json(page([{ id: "r0" }, { id: "r2" }]));
      }),
    );
    expect(await getVariants({ id: "r1", variant_of: "r0" })).toEqual([{ id: "r0" }, { id: "r2" }]);
    expect(filter).toBe(`status = "published" && (variant_of = "r1" || id = "r0")`);
  });

  it("returns no variants and logs when PocketBase fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(http.get(list, () => HttpResponse.json({ message: "boom" }, { status: 500 })));
    expect(await getVariants({ id: "r1", variant_of: "" })).toEqual([]);
    expect(log).toHaveBeenCalledWith("recipes: could not list the variants of", "r1", expect.anything());
  });
});
