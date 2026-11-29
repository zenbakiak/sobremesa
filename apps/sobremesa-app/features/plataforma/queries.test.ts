import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { server } from "@/lib/test/msw";
import { MEMORIES, RECIPES } from "./kinds";
import { myListFilter, myListQuery, setStatus } from "./queries";

const list = "*/api/collections/recipes/records";

describe("myListFilter", () => {
  it("only asks for the person's records, in any status", () => {
    expect(myListFilter("u1", { q: "", status: "", page: 1 })).toBe('author = "u1"');
  });

  it("adds the title search and the status, escaped", () => {
    expect(myListFilter("u1", { q: 'pan "de" elote', status: "in_review", page: 1 })).toBe(
      'author = "u1" && title ~ "pan \\"de\\" elote" && status = "in_review"',
    );
  });
});

describe("myListQuery", () => {
  it("asks PocketBase for one page of 25, most recently changed first", async () => {
    let params: URLSearchParams | undefined;
    server.use(
      http.get(list, ({ request }) => {
        params = new URL(request.url).searchParams;
        return HttpResponse.json({
          page: 2,
          perPage: 25,
          totalItems: 26,
          totalPages: 2,
          items: [{ id: "r1" }],
        });
      }),
    );
    const query = myListQuery(RECIPES, "u1", { q: "", status: "draft", page: 2 });
    expect(query.queryKey).toEqual(["recipes", "mine", "u1", { q: "", status: "draft", page: 2 }]);
    const page = await query.queryFn!({} as never);
    expect(page.items).toEqual([{ id: "r1" }]);
    expect(params?.get("page")).toBe("2");
    expect(params?.get("perPage")).toBe("25");
    expect(params?.get("sort")).toBe("-updated");
    expect(params?.get("filter")).toBe('author = "u1" && status = "draft"');
  });

  it("lists memories from notes", async () => {
    let asked = false;
    server.use(
      http.get("*/api/collections/notes/records", () => {
        asked = true;
        return HttpResponse.json({ page: 1, perPage: 25, totalItems: 0, totalPages: 0, items: [] });
      }),
    );
    const query = myListQuery(MEMORIES, "u1", { q: "", status: "", page: 1 });
    expect(query.queryKey[0]).toBe("notes");
    await query.queryFn!({} as never);
    expect(asked).toBe(true);
  });
});

describe("setStatus", () => {
  it("sends only the new status", async () => {
    let body: unknown;
    server.use(
      http.patch(`${list}/r1`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ id: "r1", status: "archived" });
      }),
    );
    await setStatus(RECIPES, "r1", "archived");
    expect(body).toEqual({ status: "archived" });
  });
});

describe("myListQuery for memories", () => {
  it("brings their kind, the start of their text and their recipe", async () => {
    let params: URLSearchParams | undefined;
    server.use(
      http.get("*/api/collections/notes/records", ({ request }) => {
        params = new URL(request.url).searchParams;
        return HttpResponse.json({ page: 1, perPage: 25, totalItems: 0, totalPages: 0, items: [] });
      }),
    );
    await myListQuery(MEMORIES, "u1", { q: "", status: "", page: 1 }).queryFn!({} as never);
    expect(params?.get("expand")).toBe("recipe");
    expect(params?.get("fields")).toContain("kind,body:excerpt(120,true),recipe,expand.recipe.slug");
  });
});
