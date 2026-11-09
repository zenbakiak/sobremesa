import { describe, expect, it } from "vitest";
import { QUEUE_BASE, reviewHref } from "./params";

describe("moderation paths", () => {
  it("gives each tab its own queue", () => {
    expect(QUEUE_BASE).toEqual({
      recipes: "/plataforma/moderacion",
      notes: "/plataforma/moderacion/memorias",
    });
  });

  it("links a recipe and a memory to their review pages", () => {
    expect(reviewHref("recipes", "r1")).toBe("/plataforma/moderacion/recetas/r1");
    expect(reviewHref("notes", "n1")).toBe("/plataforma/moderacion/memorias/n1");
  });
});
