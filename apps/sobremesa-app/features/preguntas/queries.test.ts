import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { server } from "@/lib/test/msw";
import { getFaqGroups } from "./queries";

const boom = () => HttpResponse.json({ message: "boom" }, { status: 500 });
const fail = () =>
  server.use(
    http.get("*/api/collections/faq_categories/records", boom),
    http.get("*/api/collections/faqs/records", boom),
  );

describe("getFaqGroups", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("is null and logs when PocketBase fails (the page says so)", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    fail();
    expect(await getFaqGroups()).toBeNull();
    expect(log).toHaveBeenCalledWith("faq: could not list the questions", expect.anything());
  });

  it("throws with the edge on (a 5xx, never the notice kept by Cloudflare)", async () => {
    vi.stubEnv("ENABLE_CACHE", "true");
    vi.stubEnv("CLOUDFLARE_ZONE_ID", "z1");
    fail();
    await expect(getFaqGroups()).rejects.toMatchObject({ status: 500 });
  });

  it("degrades with the cache on but no zone (the edge is off)", async () => {
    vi.stubEnv("ENABLE_CACHE", "true");
    vi.spyOn(console, "error").mockImplementation(() => {});
    fail();
    expect(await getFaqGroups()).toBeNull();
  });
});
