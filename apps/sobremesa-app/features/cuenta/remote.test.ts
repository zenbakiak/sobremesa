import { describe, expect, it } from "vitest";
import { remoteChange } from "./remote";

describe("remoteChange", () => {
  it("ignores the version the form already shows (the echo of its own save)", () => {
    expect(remoteChange("2026-11-07 10:00:00Z", "2026-11-07 10:00:00Z", true)).toBe("ignore");
  });

  it("takes a newer version into a form without unsaved changes", () => {
    expect(remoteChange("2026-11-07 10:05:00Z", "2026-11-07 10:00:00Z", false)).toBe("reset");
  });

  it("only warns when the person has unsaved changes", () => {
    expect(remoteChange("2026-11-07 10:05:00Z", "2026-11-07 10:00:00Z", true)).toBe("stale");
  });
});
