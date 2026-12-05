// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const sdk = vi.hoisted(() => ({ created: [] as unknown[][], capture: vi.fn() }));

vi.mock("posthog-node", () => ({
  PostHog: class {
    constructor(...args: unknown[]) {
      sdk.created.push(args);
    }
    captureExceptionImmediate = sdk.capture;
  },
}));

const KEY = "phc_test";
const error = Object.assign(new Error("boom"), { digest: "123" });
const context = {
  routerKind: "App Router",
  routePath: "/recetas/[slug]",
  routeType: "render",
  renderSource: "react-server-components",
  revalidateReason: undefined,
  renderType: "dynamic",
} as const;
const posthogCookie = (id: string) =>
  `ph_${KEY}_posthog=${encodeURIComponent(JSON.stringify({ distinct_id: id }))}`;
const request = (cookie?: string) => ({
  path: "/recetas/cabrito?x=1",
  method: "GET",
  headers: { authorization: "Bearer secret-token", ...(cookie ? { cookie } : {}) },
});

async function report(req: ReturnType<typeof request>) {
  vi.resetModules();
  const { reportServerError } = await import("./server-errors");
  await reportServerError(error, req, context);
}

beforeEach(() => {
  sdk.created.length = 0;
  sdk.capture.mockReset();
  vi.unstubAllEnvs();
  vi.stubEnv("POSTHOG_KEY", KEY);
  vi.stubEnv("POSTHOG_HOST", "http://127.0.0.1:9999/ingest");
});

describe("reportServerError", () => {
  it("sends $exception with where it failed to the real host, as the signed-in person", async () => {
    await report(request(`a=1; ${posthogCookie("pb_user_1")}; pb_auth=secret-cookie`));
    expect(sdk.created).toEqual([[KEY, { host: "http://127.0.0.1:9999" }]]);
    expect(sdk.capture).toHaveBeenCalledWith(error, {
      distinctId: "pb_user_1",
      properties: {
        routerKind: "App Router",
        routePath: "/recetas/[slug]",
        routeType: "render",
        renderSource: "react-server-components",
        revalidateReason: undefined,
        path: "/recetas/cabrito?x=1",
        method: "GET",
        digest: "123",
      },
    });
  });

  it("leaves the distinct id to PostHog (personless) without the browser's cookie", async () => {
    await report(request("pb_auth=secret-cookie"));
    expect(sdk.capture.mock.calls[0][1].distinctId).toBeUndefined();
  });

  it("sends no header or cookie", async () => {
    await report(request(`${posthogCookie("pb_user_1")}; pb_auth=secret-cookie`));
    const sent = JSON.stringify(sdk.capture.mock.calls[0][1]);
    expect(sent).not.toMatch(/secret|cookie|authorization|headers|ph_phc/i);
  });

  it("sends nothing without a key", async () => {
    const log = vi.spyOn(console, "error");
    vi.stubEnv("POSTHOG_KEY", "");
    await report(request());
    expect(sdk.created).toEqual([]);
    expect(sdk.capture).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
    log.mockRestore();
  });

  it("never throws when PostHog fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    sdk.capture.mockRejectedValue(new Error("down"));
    await expect(report(request())).resolves.toBeUndefined();
    expect(log).toHaveBeenCalledWith("PostHog: could not report a server error", expect.any(Error));
    log.mockRestore();
  });
});

describe("browserDistinctId", () => {
  it("reads only the cookie of this key and survives a broken one", async () => {
    const { browserDistinctId } = await import("./server-errors");
    expect(browserDistinctId([posthogCookie("u1")], KEY)).toBe("u1");
    expect(browserDistinctId(posthogCookie("u1"), "phc_other")).toBeUndefined();
    expect(browserDistinctId(`ph_${KEY}_posthog=%7Bnot-json`, KEY)).toBeUndefined();
    expect(browserDistinctId(undefined, KEY)).toBeUndefined();
  });
});
