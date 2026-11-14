import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { server } from "@/lib/test/msw";
import { inOrder, savedPageQuery } from "./queries";

const list = (items: unknown[], totalPages = 1) =>
  HttpResponse.json({ page: 1, perPage: 25, totalItems: items.length, totalPages, items });

describe("inOrder", () => {
  it("keeps the order of the ids and drops what didn't come or isn't published", () => {
    const records = [
      { id: "b", status: "published" },
      { id: "c", status: "draft" },
      { id: "a", status: "published" },
    ];
    expect(inOrder(["a", "x", "b", "c"], records).map((r) => r.id)).toEqual(["a", "b"]);
  });
});

describe("savedPageQuery", () => {
  it("loads the saved recipes by id, published only, in the bookmarks' order", async () => {
    let bookmarkFilter: string | null = null;
    let recipeFilter: string | null = null;
    server.use(
      http.get("*/api/collections/bookmarks/records", ({ request }) => {
        bookmarkFilter = new URL(request.url).searchParams.get("filter");
        return list([{ target: "recipes/r2" }, { target: "recipes/r1" }, { target: "recipes/gone" }], 2);
      }),
      http.get("*/api/collections/recipes/records", ({ request }) => {
        recipeFilter = new URL(request.url).searchParams.get("filter");
        // The server already leaves out what isn't published; one that slips through is dropped anyway.
        return list([
          { id: "r1", status: "published", title: "Uno" },
          { id: "r2", status: "published", title: "Dos" },
          { id: "gone", status: "archived", title: "Archivada" },
        ]);
      }),
    );
    const page = await savedPageQuery("u1", { tab: "saved", type: "recipes", page: 1 }).queryFn!({} as never);
    expect(bookmarkFilter).toBe('user = "u1" && target ~ "recipes/%"');
    expect(recipeFilter).toBe('status = "published" && (id = "r2" || id = "r1" || id = "gone")');
    expect(page).toMatchObject({ type: "recipes", totalPages: 2 });
    expect(page.items.map((r) => r.id)).toEqual(["r2", "r1"]);
  });

  it("loads hearted memories as cards with their media, counts and bookmarks, skipping unpublished ones", async () => {
    let noteFilter: string | null = null;
    server.use(
      http.get("*/api/sobremesa/likes/mine", ({ request }) => {
        expect(new URL(request.url).searchParams.get("type")).toBe("notes");
        return HttpResponse.json({
          items: [
            { target: "notes/n1", id: "n1", day: "2026-11-14" },
            { target: "notes/n2", id: "n2", day: "2026-11-13" },
          ],
          page: 1,
          totalPages: 1,
        });
      }),
      http.get("*/api/collections/notes/records", ({ request }) => {
        noteFilter = new URL(request.url).searchParams.get("filter");
        return list([
          {
            id: "n1",
            status: "published",
            kind: "photo_set",
            title: "La mesa",
            body: "",
            signature: "",
            published_at: "2026-11-10 10:00:00.000Z",
            recipe: "r1",
            expand: { author: { name: "Ana" }, recipe: { slug: "caldo", title: "Caldo" } },
          },
        ]);
      }),
      http.get("*/api/collections/media/records", () =>
        list([
          { id: "m1", collectionId: "c_media", note: "n1", file: "a.jpg", title: "", alt: "Mesa", sort: 0 },
          { id: "m9", collectionId: "c_media", note: "otra", file: "b.jpg", title: "", alt: "", sort: 0 },
        ]),
      ),
      http.get("*/api/sobremesa/stats", () =>
        HttpResponse.json({ "notes/n1": { impressions: 0, views: 3, likes: 7, liked: true } }),
      ),
      http.get("*/api/collections/bookmarks/records", () => list([{ target: "notes/n1" }])),
    );
    const page = await savedPageQuery("u1", { tab: "hearts", type: "notes", page: 1 }).queryFn!({} as never);
    expect(noteFilter).toBe(
      'status = "published" && recipe.status = "published" && (id = "n1" || id = "n2")',
    );
    if (page.type !== "notes") throw new Error("expected memories");
    expect(page.items).toHaveLength(1);
    expect(page.items[0]).toMatchObject({
      id: "n1",
      signature: "Ana",
      recipe: { slug: "caldo", title: "Caldo" },
      stats: { likes: 7, views: 3 },
      liked: true,
      saved: true,
    });
    expect(page.items[0].media.map((m) => m.id)).toEqual(["m1"]);
  });

  it("asks nothing more when the page is empty", async () => {
    server.use(http.get("*/api/collections/bookmarks/records", () => list([], 0)));
    const page = await savedPageQuery("u1", { tab: "saved", type: "notes", page: 1 }).queryFn!({} as never);
    expect(page).toEqual({ type: "notes", items: [], totalPages: 0 });
  });
});
