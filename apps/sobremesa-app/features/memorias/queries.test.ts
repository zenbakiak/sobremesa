import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { server } from "@/lib/test/msw";
import { getLatestMemories, hasRecipeMemories, latestMemoriesQuery } from "./queries";

const list = "*/api/collections/notes/records";

describe("latestMemoriesQuery", () => {
  it("asks for the seven newest published notes of any kind", () => {
    expect(latestMemoriesQuery()).toEqual({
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

describe("getLatestMemories", () => {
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
          items: [{ id: "n1" }],
        });
      }),
    );
    expect(await getLatestMemories()).toEqual([{ id: "n1" }]);
    expect(params?.get("filter")).toBe('status = "published"');
    expect(params?.get("sort")).toBe("-published_at");
    expect(params?.get("perPage")).toBe("7");
  });

  it("returns no memories and logs when PocketBase fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(http.get(list, () => HttpResponse.error()));
    expect(await getLatestMemories()).toEqual([]);
    expect(log).toHaveBeenCalledWith("home: could not list the latest memories", expect.anything());
  });
});

describe("hasRecipeMemories", () => {
  afterEach(() => vi.restoreAllMocks());

  it("looks for one published note of the recipe", async () => {
    let params: URLSearchParams | undefined;
    server.use(
      http.get(list, ({ request }) => {
        params = new URL(request.url).searchParams;
        return HttpResponse.json({
          page: 1,
          perPage: 1,
          totalItems: -1,
          totalPages: -1,
          items: [{ id: "n1" }],
        });
      }),
    );
    expect(await hasRecipeMemories("r1")).toBe(true);
    expect(params?.get("filter")).toBe('status = "published" && recipe = "r1"');
    expect(params?.get("perPage")).toBe("1");
  });

  it("is false without published notes", async () => {
    server.use(
      http.get(list, () =>
        HttpResponse.json({ page: 1, perPage: 1, totalItems: -1, totalPages: -1, items: [] }),
      ),
    );
    expect(await hasRecipeMemories("r1")).toBe(false);
  });

  it("is false and logs when PocketBase fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(http.get(list, () => HttpResponse.json({ message: "boom" }, { status: 500 })));
    expect(await hasRecipeMemories("r1")).toBe(false);
    expect(log).toHaveBeenCalledWith(
      "recipe page: could not look for the memories of",
      "r1",
      expect.anything(),
    );
  });
});
