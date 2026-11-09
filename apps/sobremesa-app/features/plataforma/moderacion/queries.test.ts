import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { server } from "@/lib/test/msw";
import { approve, queueCountQuery, queueFilter, queueQuery, sendBack } from "./queries";

const records = (c: string) => `*/api/collections/${c}/records`;
const page = (items: unknown[], totalItems = items.length) =>
  HttpResponse.json({ page: 1, perPage: 25, totalItems, totalPages: 1, items });

describe("queueFilter", () => {
  it("only asks for what is in review", () => {
    expect(queueFilter("")).toBe('status = "in_review"');
  });

  it("searches the title and the author's name, escaped", () => {
    expect(queueFilter('pan "de" elote')).toBe(
      'status = "in_review" && (title ~ "pan \\"de\\" elote" || author.name ~ "pan \\"de\\" elote")',
    );
  });
});

describe("queueQuery", () => {
  it.each(["recipes", "notes"] as const)(
    "asks %s for one page of 25, the longest waiting first, with the author",
    async (kind) => {
      let params: URLSearchParams | undefined;
      server.use(
        http.get(records(kind), ({ request }) => {
          params = new URL(request.url).searchParams;
          return page([{ id: "r1" }]);
        }),
      );
      const query = queueQuery(kind, { q: "ana", page: 3 });
      expect(query.queryKey).toEqual(["moderation", kind, "queue", { q: "ana", page: 3 }]);
      expect((await query.queryFn!({} as never)).items).toEqual([{ id: "r1" }]);
      expect(params?.get("page")).toBe("3");
      expect(params?.get("perPage")).toBe("25");
      expect(params?.get("sort")).toBe("updated");
      expect(params?.get("expand")).toBe("author");
      expect(params?.get("filter")).toBe('status = "in_review" && (title ~ "ana" || author.name ~ "ana")');
    },
  );
});

describe("queueCountQuery", () => {
  it("counts everything in review, whatever the search", async () => {
    let filter: string | null = null;
    server.use(
      http.get(records("notes"), ({ request }) => {
        filter = new URL(request.url).searchParams.get("filter");
        return page([{ id: "n1" }], 7);
      }),
    );
    expect(await queueCountQuery("notes").queryFn!({} as never)).toBe(7);
    expect(filter).toBe('status = "in_review"');
  });
});

describe("decisions", () => {
  it("approving only publishes: the server sets the date and the slug and clears the note", async () => {
    let body: unknown;
    server.use(
      http.patch(`${records("recipes")}/r1`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ id: "r1" });
      }),
    );
    await approve("recipes", "r1");
    expect(body).toEqual({ status: "published" });
  });

  it("sending back returns it to draft with the note", async () => {
    let body: unknown;
    server.use(
      http.patch(`${records("notes")}/n1`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ id: "n1" });
      }),
    );
    await sendBack("notes", "n1", "Falta la foto.");
    expect(body).toEqual({ status: "draft", review_note: "Falta la foto." });
  });
});
