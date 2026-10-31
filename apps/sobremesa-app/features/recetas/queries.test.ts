import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { server } from "@/lib/test/msw";
import { getLatestRecipes, latestRecipesQuery } from "./queries";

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
