import { http, HttpResponse } from "msw";
import { BaseAuthStore, LocalAuthStore } from "pocketbase";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { server } from "./test/msw";

// pb() is a singleton: each test loads a fresh copy of the module.
const freshPb = async () => (await import("./pb")).pb;

describe("pb", () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.restoreAllMocks());

  it("keeps the session in localStorage", async () => {
    const pb = await freshPb();
    expect(pb().authStore).toBeInstanceOf(LocalAuthStore);
    expect(pb()).toBe(pb());
  });

  it("falls back to a working in-memory session when the browser denies localStorage", async () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });
    const pb = await freshPb();
    const client = pb();
    expect(client.authStore).toBeInstanceOf(BaseAuthStore);
    expect(client.authStore).not.toBeInstanceOf(LocalAuthStore);
    client.authStore.save("token", null);
    expect(client.authStore.token).toBe("token");

    server.use(http.get("*/api/health", () => HttpResponse.json({ code: 200, message: "ok", data: {} })));
    await expect(client.health.check()).resolves.toMatchObject({ message: "ok" });
  });
});
