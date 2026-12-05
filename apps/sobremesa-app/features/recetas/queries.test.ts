import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { server } from "@/lib/test/msw";
import {
  getLatestRecipes,
  getRecipe,
  getRecipeList,
  getRelated,
  getStoryMedia,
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
      options: {
        filter: 'status = "published"',
        sort: "-published_at",
        expand: "author,terms,terms.taxonomy",
      },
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
    expect(params?.get("expand")).toBe("author,terms,terms.taxonomy");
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
        expand: "author,terms,terms.taxonomy",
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

  it("keeps every field, the public memory (PRD-10) and the panel color included", async () => {
    let params: URLSearchParams | undefined;
    const recipe = {
      id: "r1",
      slug: "glorias",
      memory: "En casa de la abuela…",
      color: "rgba(1, 2, 3, 0.7)",
    };
    server.use(
      http.get(list, ({ request }) => {
        params = new URL(request.url).searchParams;
        return HttpResponse.json(page([recipe]));
      }),
    );
    expect(await getRecipe("glorias")).toEqual(recipe);
    expect(params?.has("fields")).toBe(false);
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

describe("getStoryMedia", () => {
  afterEach(() => vi.restoreAllMocks());
  const media = "*/api/collections/media/records";

  it("asks for the photos of the recipe in their order", async () => {
    let params: URLSearchParams | undefined;
    server.use(
      http.get(media, ({ request }) => {
        params = new URL(request.url).searchParams;
        return HttpResponse.json(page([{ id: "m1" }]));
      }),
    );
    expect(await getStoryMedia("r1")).toEqual([{ id: "m1" }]);
    expect(params?.get("filter")).toBe('recipe = "r1"');
    expect(params?.get("sort")).toBe("sort,created");
  });

  it("returns no photos and logs when PocketBase fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(http.get(media, () => HttpResponse.json({ message: "boom" }, { status: 500 })));
    expect(await getStoryMedia("r1")).toEqual([]);
    expect(log).toHaveBeenCalledWith("recipes: could not list the story photos of", "r1", expect.anything());
  });
});

describe("getRelated", () => {
  afterEach(() => vi.restoreAllMocks());
  const related = "*/api/sobremesa/recipes/r1/related";
  const item = {
    id: "r2",
    collectionId: "c1",
    title: "Asado de boda",
    slug: "asado",
    cover: "a.jpg",
    label: { key: "guisados", name: { es: "Guisados", en: "Stews" }, color: "#983511" },
  };

  it("asks the server for five recipes like this one and keeps the cards it sent", async () => {
    let limit: string | null | undefined;
    server.use(
      http.get(related, ({ request }) => {
        limit = new URL(request.url).searchParams.get("limit");
        return HttpResponse.json({
          items: [item, { ...item, id: "r3", slug: "r3", cover: "", label: null }],
        });
      }),
    );
    expect(await getRelated("r1")).toEqual([item, { ...item, id: "r3", slug: "r3", cover: "", label: null }]);
    expect(limit).toBe("5");
  });

  it("drops items a card can't show and labels without a name; never more than five", async () => {
    server.use(
      http.get(related, () =>
        HttpResponse.json({
          items: [
            { ...item, slug: "" },
            { id: "x", title: "Sin colección", slug: "x" },
            { ...item, id: "r3", label: { key: "k", color: "#000000" } },
            { ...item, id: "r4", label: { ...item.label, color: 7 } },
            { ...item, id: "r5" },
            { ...item, id: "r6" },
            { ...item, id: "r7" },
            { ...item, id: "r8" },
          ],
        }),
      ),
    );
    const got = await getRelated("r1");
    expect(got.map((r) => r.id)).toEqual(["r3", "r4", "r5", "r6", "r7"]);
    expect(got[0]!.label).toBeNull();
    expect(got[1]!.label).toEqual({ ...item.label, color: "" });
  });

  it("returns none and logs when the route fails or answers something else", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(http.get(related, () => HttpResponse.json({ message: "boom" }, { status: 500 })));
    expect(await getRelated("r1")).toEqual([]);
    server.use(http.get(related, () => HttpResponse.json({ results: [] })));
    expect(await getRelated("r1")).toEqual([]);
    expect(log).toHaveBeenCalledTimes(2);
    expect(log).toHaveBeenCalledWith(
      "recipes: could not list the recipes related to",
      "r1",
      expect.anything(),
    );
  });
});

describe("with the edge on (ENABLE_CACHE and CLOUDFLARE_ZONE_ID, PRD-22)", () => {
  afterEach(() => vi.unstubAllEnvs());
  const edgeOn = () => {
    vi.stubEnv("ENABLE_CACHE", "true");
    vi.stubEnv("CLOUDFLARE_ZONE_ID", "z1");
  };

  it("getRecipe throws a PocketBase error instead of a 404 the edge would keep, and is still null on a 404", async () => {
    edgeOn();
    server.use(http.get(list, () => HttpResponse.json({ message: "boom" }, { status: 500 })));
    await expect(getRecipe("caida-con-borde")).rejects.toMatchObject({ status: 500 });
    server.use(http.get(list, () => HttpResponse.json(page([]))));
    expect(await getRecipe("no-esta-con-borde")).toBeNull();
  });

  it("getRelated throws instead of leaving the band out", async () => {
    edgeOn();
    server.use(
      http.get("*/api/sobremesa/recipes/r1/related", () =>
        HttpResponse.json({ message: "boom" }, { status: 500 }),
      ),
    );
    await expect(getRelated("r1")).rejects.toMatchObject({ status: 500 });
  });
});
