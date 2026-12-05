import { beforeEach, describe, expect, it, vi } from "vitest";

// Each test starts from a fresh module: without PostHog connected.
beforeEach(() => vi.resetModules());
const fresh = () => import("./analytics");

describe("track", () => {
  it("does nothing, and does not throw, while PostHog is off or not loaded", async () => {
    const { track, reportError } = await fresh();
    expect(() => track("bookmark_toggled", { saved: true })).not.toThrow();
    expect(() => reportError(new Error("boom"))).not.toThrow();
  });

  it("drops what came before PostHog loaded and forwards what comes after", async () => {
    const { connectAnalytics, track } = await fresh();
    const client = { capture: vi.fn(), captureException: vi.fn() };
    track("faq_saved", { action: "created", active: true });
    connectAnalytics(client);
    track("search_submitted");
    track("bookmark_toggled", { saved: false });
    expect(client.capture.mock.calls).toEqual([
      ["search_submitted", undefined],
      ["bookmark_toggled", { saved: false }],
    ]);
  });

  it("reports a caught error once PostHog is loaded", async () => {
    const { connectAnalytics, reportError } = await fresh();
    const client = { capture: vi.fn(), captureException: vi.fn() };
    connectAnalytics(client);
    const error = new Error("boom");
    reportError(error);
    expect(client.captureException).toHaveBeenCalledWith(error);
  });
});
