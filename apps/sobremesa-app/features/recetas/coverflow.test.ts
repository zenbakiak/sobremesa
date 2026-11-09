import { describe, expect, it } from "vitest";
import {
  moveActive,
  NO_WHEEL,
  slidePosition,
  SWIPE_THRESHOLD as T,
  swipeStep,
  WHEEL_GESTURE_GAP as GAP,
  wheelStep,
  type WheelGesture,
} from "./coverflow";

describe("slidePosition", () => {
  it("puts the active card in front and two on each side, wrapping around", () => {
    expect([0, 1, 2, 3, 4, 5, 6].map((i) => slidePosition(i, 0, 7))).toEqual([0, 1, 2, "far", "far", -2, -1]);
    expect([0, 1, 2, 3, 4, 5, 6].map((i) => slidePosition(i, 3, 7))).toEqual(["far", -2, -1, 0, 1, 2, "far"]);
  });

  it("handles carousels shorter than five cards", () => {
    expect([0, 1].map((i) => slidePosition(i, 1, 2))).toEqual([-1, 0]);
    expect([0].map((i) => slidePosition(i, 0, 1))).toEqual([0]);
  });
});

describe("moveActive", () => {
  it("wraps in both directions", () => {
    expect(moveActive(6, 1, 7)).toBe(0);
    expect(moveActive(0, -1, 7)).toBe(6);
    expect(moveActive(2, 1, 7)).toBe(3);
  });
});

describe("swipeStep", () => {
  it("moves one card against the drag once past the threshold", () => {
    expect(swipeStep(-T - 20, 5)).toBe(1);
    expect(swipeStep(T + 20, -5)).toBe(-1);
    expect(swipeStep(-T, 0)).toBe(1);
  });

  it("ignores short and mostly vertical drags", () => {
    expect(swipeStep(-T + 1, 0)).toBe(0);
    expect(swipeStep(T - 10, 2)).toBe(0);
    expect(swipeStep(-T - 20, T + 40)).toBe(0);
  });
});

describe("wheelStep", () => {
  /** Feeds `events` ([dx, dy, ms]) in order and returns the steps taken (null for vertical events). */
  const feed = (events: [number, number, number][]) => {
    let g: WheelGesture = NO_WHEEL;
    return events.map(([dx, dy, now]) => {
      const r = wheelStep(g, dx, dy, now);
      if (r) g = r.gesture;
      return r && r.step;
    });
  };

  it("adds deltaX up until the threshold", () => {
    expect(
      feed([
        [T / 2, 0, 0],
        [T / 4, 0, 16],
        [T / 4, 0, 32],
      ]),
    ).toEqual([0, 0, 1]);
    expect(feed([[-T, 0, 0]])).toEqual([-1]);
  });

  it("moves one card per gesture, however long the inertia", () => {
    const inertia = Array.from({ length: 30 }, (_, i) => [T, 0, i * 16] as [number, number, number]);
    expect(feed(inertia).filter((s) => s !== 0)).toEqual([1]);
  });

  it("starts a new gesture after a pause, dropping what the last one summed", () => {
    expect(
      feed([
        [T, 0, 0],
        [T, 0, 16],
        [T, 0, 16 + GAP + 1],
      ]),
    ).toEqual([1, 0, 1]);
    expect(
      feed([
        [T / 2, 0, 0],
        [T / 2, 0, GAP + 1],
      ]),
    ).toEqual([0, 0]);
  });

  it("leaves mostly vertical events to the page", () => {
    expect(
      feed([
        [0, 100, 0],
        [10, 50, 16],
      ]),
    ).toEqual([null, null]);
  });
});
