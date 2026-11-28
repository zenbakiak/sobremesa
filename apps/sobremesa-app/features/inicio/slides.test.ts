import { describe, expect, it } from "vitest";
import { DEFAULT_DURATION_MS, entranceFor, nextIndex, slideDuration } from "./slides";

describe("entranceFor", () => {
  it("gives each preset its own entrance", () => {
    const tween = (preset: string) => entranceFor(preset).tween;
    expect(tween("fade")).toEqual({ opacity: [0, 1] });
    expect(tween("slide-left")).toEqual({ translateX: ["100%", "0%"] });
    expect(tween("slide-right")).toEqual({ translateX: ["-100%", "0%"] });
    expect(tween("slide-up")).toEqual({ translateY: ["100%", "0%"] });
    expect(tween("slide-down")).toEqual({ translateY: ["-100%", "0%"] });
    expect(tween("zoom")).toEqual({ opacity: [0, 1], scale: [1.15, 1] });
    expect(tween("zoom-out")).toEqual({ opacity: [0, 1], scale: [0.85, 1] });
    expect(tween("ken-burns")).toEqual({ opacity: [0, 1] });
    expect(tween("blur")).toMatchObject({ filter: ["blur(16px)", "blur(0px)"] });
    expect(tween("wipe")).toEqual({ clipPath: ["inset(0% 100% 0% 0%)", "inset(0% 0% 0% 0%)"] });
    expect(tween("circle")).toEqual({ clipPath: ["circle(0% at 50% 50%)", "circle(150% at 50% 50%)"] });
    expect(tween("flip")).toEqual({ rotateY: ["90deg", "0deg"] });
    expect(tween("rise")).toEqual({ opacity: [0, 1], translateY: ["12%", "0%"] });
  });

  it("eases out, with a slight overshoot for rise", () => {
    expect(entranceFor("fade").ease).toBe("outQuad");
    expect(entranceFor("flip").ease).toBe("outQuad");
    expect(entranceFor("rise").ease).toMatch(/^outBack/);
  });

  it("only ken-burns keeps zooming in while on screen", () => {
    expect(entranceFor("ken-burns").hold).toEqual({ scale: [1, 1.08] });
    for (const preset of ["fade", "zoom", "zoom-out", "rise"])
      expect(entranceFor(preset).hold).toBeUndefined();
  });

  it("fades for a preset it doesn't know, an empty one or none", () => {
    for (const preset of ["spin", "", undefined, "toString", "__proto__"])
      expect(entranceFor(preset)).toEqual({ tween: { opacity: [0, 1] }, ease: "outQuad" });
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
