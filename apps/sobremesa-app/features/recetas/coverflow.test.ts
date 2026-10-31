import { describe, expect, it } from "vitest";
import { moveActive, slidePosition } from "./coverflow";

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
