import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { server } from "@/lib/test/msw";
import { getLegalPage } from "./queries";

const list = "*/api/collections/legal_pages/records";
const page = (items: object[]) => ({ page: 1, perPage: 1, totalItems: items.length, totalPages: 1, items });

describe("getLegalPage", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("asks for the page with that slug", async () => {
    let filter: string | null | undefined;
    server.use(
      http.get(list, ({ request }) => {
        filter = new URL(request.url).searchParams.get("filter");
        return HttpResponse.json(page([{ id: "l1", slug: "aviso-de-privacidad", title: "Aviso" }]));
      }),
    );
    expect(await getLegalPage("aviso-de-privacidad")).toMatchObject({ id: "l1", title: "Aviso" });
    expect(filter).toBe('slug = "aviso-de-privacidad"');
  });

  it("is null when there is no such page (the route answers 404)", async () => {
    server.use(http.get(list, () => HttpResponse.json(page([]))));
    expect(await getLegalPage("otra")).toBeNull();
  });

  it("is null and logs when PocketBase fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(http.get(list, () => HttpResponse.json({ message: "boom" }, { status: 500 })));
    expect(await getLegalPage("terminos-y-condiciones")).toBeNull();
    expect(log).toHaveBeenCalledWith("legal: could not load", "terminos-y-condiciones", expect.anything());
  });

  it("throws with the edge on (a 5xx, never a 404 kept by Cloudflare)", async () => {
    vi.stubEnv("ENABLE_CACHE", "true");
    vi.stubEnv("CLOUDFLARE_ZONE_ID", "z1");
    server.use(http.get(list, () => HttpResponse.json({ message: "boom" }, { status: 500 })));
    await expect(getLegalPage("aviso-de-privacidad")).rejects.toMatchObject({ status: 500 });
  });
});
