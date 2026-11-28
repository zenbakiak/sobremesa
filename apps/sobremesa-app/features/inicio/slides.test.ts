import { describe, expect, it } from "vitest";
import { DEFAULT_DURATION_MS, entranceFor, nextIndex, slideDuration } from "./slides";

describe("entranceFor", () => {
  it("gives each preset its own entrance", () => {
    expect(entranceFor("fade")).toEqual({ opacity: [0, 1] });
    expect(entranceFor("slide-left")).toEqual({ translateX: ["100%", "0%"] });
    expect(entranceFor("slide-up")).toEqual({ translateY: ["100%", "0%"] });
    expect(entranceFor("zoom")).toMatchObject({ scale: [1.15, 1] });
    expect(entranceFor("blur")).toMatchObject({ filter: ["blur(16px)", "blur(0px)"] });
  });

  it("fades for a preset it doesn't know, an empty one or none", () => {
    for (const preset of ["spin", "", undefined, "toString", "__proto__"])
      expect(entranceFor(preset)).toEqual({ opacity: [0, 1] });
  });
});

describe("nextIndex", () => {
  it("moves on one slide and wraps after the last", () => {
    expect(nextIndex(0, 3)).toBe(1);
    expect(nextIndex(1, 3)).toBe(2);
    expect(nextIndex(2, 3)).toBe(0);
    expect(nextIndex(0, 1)).toBe(0);
    expect(nextIndex(0, 0)).toBe(0);
  });
});

describe("slideDuration", () => {
  it("keeps each slide its own duration", () => {
    expect(slideDuration({ duration: 8000 })).toBe(8000);
    expect(slideDuration({ duration: 1000 })).toBe(1000);
  });

  it("falls back to 5 s for a missing or too short duration", () => {
    for (const duration of [0, 999, -5, Number.NaN])
      expect(slideDuration({ duration })).toBe(DEFAULT_DURATION_MS);
  });
});
