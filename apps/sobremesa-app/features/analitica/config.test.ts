import { describe, expect, it } from "vitest";
import { gaMeasurementId, posthogRewrites, posthogSettings } from "./config";

describe("gaMeasurementId", () => {
  it("is off without a value", () => {
    expect(gaMeasurementId(undefined)).toBeNull();
    expect(gaMeasurementId("")).toBeNull();
    expect(gaMeasurementId("  ")).toBeNull();
  });

  it("returns the trimmed id", () => {
    expect(gaMeasurementId(" G-TEST123 ")).toBe("G-TEST123");
  });

  it("rejects anything that is not a G- id", () => {
    expect(() => gaMeasurementId("UA-1234-1")).toThrow(/G-XXXXXXX/);
    expect(() => gaMeasurementId("G-1');alert(1)//")).toThrow();
  });
});

describe("posthogSettings", () => {
  it("is off without a key, whatever the host", () => {
    expect(posthogSettings(undefined, "https://eu.i.posthog.com")).toBeNull();
    expect(posthogSettings(" ", undefined)).toBeNull();
  });

  it("defaults to the US cloud", () => {
    expect(posthogSettings("phc_test", undefined)).toEqual({
      key: "phc_test",
      host: "https://us.i.posthog.com",
      assetsHost: "https://us-assets.i.posthog.com",
      uiHost: "https://us.posthog.com",
    });
  });

  it("derives the EU assets and app hosts", () => {
    expect(posthogSettings("phc_test", "https://eu.i.posthog.com/")).toMatchObject({
      host: "https://eu.i.posthog.com",
      assetsHost: "https://eu-assets.i.posthog.com",
      uiHost: "https://eu.posthog.com",
    });
  });

  it("uses a self-hosted host for everything", () => {
    expect(posthogSettings("phc_test", "https://ph.example.org")).toMatchObject({
      host: "https://ph.example.org",
      assetsHost: "https://ph.example.org",
      uiHost: "https://ph.example.org",
    });
  });

  it("rejects a host that is not a URL", () => {
    expect(() => posthogSettings("phc_test", "us.i.posthog.com")).toThrow(/NEXT_PUBLIC_POSTHOG_HOST/);
  });
});

describe("posthogRewrites", () => {
  it("adds none when PostHog is off", () => {
    expect(posthogRewrites(null)).toEqual([]);
  });

  it("sends /ingest/static to the assets host before the rest", () => {
    expect(posthogRewrites(posthogSettings("phc_test", undefined))).toEqual([
      { source: "/ingest/static/:path*", destination: "https://us-assets.i.posthog.com/static/:path*" },
      { source: "/ingest/:path*", destination: "https://us.i.posthog.com/:path*" },
    ]);
  });
});
