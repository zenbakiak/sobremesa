import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { server } from "@/lib/test/msw";
import { getGraph } from "./queries";

const boom = () => HttpResponse.json({ message: "boom" }, { status: 500 });

describe("getGraph", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("is null and logs when the API fails (the page shows its notice)", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    server.use(http.get("*/api/sobremesa/graph", boom));
    expect(await getGraph()).toBeNull();
    expect(log).toHaveBeenCalledWith("graph: could not load", expect.anything());
  });

  it("throws with the edge on (a 5xx, never the notice kept by Cloudflare)", async () => {
    vi.stubEnv("ENABLE_CACHE", "true");
    vi.stubEnv("CLOUDFLARE_ZONE_ID", "z1");
    server.use(http.get("*/api/sobremesa/graph", boom));
    await expect(getGraph()).rejects.toMatchObject({ status: 500 });
  });
});
