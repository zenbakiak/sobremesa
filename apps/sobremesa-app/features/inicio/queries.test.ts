import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { server } from "@/lib/test/msw";
import { getHeroSlides } from "./queries";

const list = "*/api/collections/hero_slides/records";

describe("getHeroSlides", () => {
  afterEach(() => vi.restoreAllMocks());

  it("asks for the active slides in their order", async () => {
    let params: URLSearchParams | undefined;
    server.use(
      http.get(list, ({ request }) => {
        params = new URL(request.url).searchParams;
        return HttpResponse.json({
          page: 1,
          perPage: 1000,
          totalItems: 1,
          totalPages: 1,
          items: [{ id: "s1" }],
        });
      }),
    );
    expect(await getHeroSlides()).toEqual([{ id: "s1" }]);
    expect(params?.get("filter")).toBe("active = true");
    expect(params?.get("sort")).toBe("order,created");
  });

  it("gives no slides (the static hero) when PocketBase fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(http.get(list, () => HttpResponse.json({ message: "boom" }, { status: 500 })));
    expect(await getHeroSlides()).toEqual([]);
    expect(console.error).toHaveBeenCalled();
  });
});
