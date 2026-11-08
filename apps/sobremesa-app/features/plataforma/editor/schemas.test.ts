import { describe, expect, it } from "vitest";
import {
  dishStep,
  firstInvalidStep,
  preparationStep,
  type RecipeValues,
  savable,
  stepOf,
  storyStep,
} from "./schemas";
import { EMPTY_VALUES } from "./values";

const story = "a".repeat(100);
const complete: RecipeValues = {
  ...EMPTY_VALUES,
  title: "Cabrito al pastor",
  region: "nl",
  ingredients_text: "1 cabrito",
  instructions: "Asar.",
  cover: "cabrito.webp",
  own_recipe: true,
  sharer_story: story,
  memory: story,
};

const errorsOf = (r: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) =>
  r.success ? [] : r.error!.issues.map((i) => String(i.path[0]));

describe("dishStep", () => {
  it("asks for a title of up to 140 characters, a state and at least one serving", () => {
    expect(dishStep.safeParse(complete).success).toBe(true);
    expect(errorsOf(dishStep.safeParse({ ...complete, title: "  ", region: "", servings: 0 }))).toEqual([
      "title",
      "servings",
      "region",
    ]);
    expect(errorsOf(dishStep.safeParse({ ...complete, title: "x".repeat(141) }))).toEqual(["title"]);
    expect(dishStep.safeParse({ ...complete, title: "x".repeat(140) }).success).toBe(true);
  });

  it("limits the summary to 600 characters and the times to whole minutes", () => {
    expect(errorsOf(dishStep.safeParse({ ...complete, summary: "x".repeat(601) }))).toEqual(["summary"]);
    expect(errorsOf(dishStep.safeParse({ ...complete, prep_minutes: "1.5", cook_minutes: "abc" }))).toEqual([
      "prep_minutes",
      "cook_minutes",
    ]);
    expect(dishStep.safeParse({ ...complete, prep_minutes: "", cook_minutes: "45" }).success).toBe(true);
    expect(errorsOf(dishStep.safeParse({ ...complete, servings: Number.NaN }))).toEqual(["servings"]);
  });
});

describe("preparationStep", () => {
  it("asks for ingredients, steps and a cover photo (stored or new)", () => {
    expect(
      errorsOf(
        preparationStep.safeParse({ ...complete, ingredients_text: " ", instructions: "", cover: "" }),
      ),
    ).toEqual(["ingredients_text", "instructions", "cover"]);
    expect(preparationStep.safeParse({ ...complete, cover: new File(["x"], "a.webp") }).success).toBe(true);
  });
});

describe("storyStep", () => {
  it("asks who shared the recipe unless it is one's own, and empties nothing by itself", () => {
    expect(storyStep.safeParse(complete).success).toBe(true);
    const shared = { ...complete, own_recipe: false };
    expect(errorsOf(storyStep.safeParse(shared))).toEqual(["shared_by"]);
    expect(storyStep.safeParse({ ...shared, shared_by: "Mi abuela Chela" }).success).toBe(true);
    expect(errorsOf(storyStep.safeParse({ ...shared, shared_by: "x".repeat(81) }))).toEqual(["shared_by"]);
  });

  it("asks for 100 to 1000 characters in the story and the memory, counted without surrounding spaces", () => {
    expect(errorsOf(storyStep.safeParse({ ...complete, sharer_story: ` ${"a".repeat(99)} ` }))).toEqual([
      "sharer_story",
    ]);
    expect(errorsOf(storyStep.safeParse({ ...complete, memory: "a".repeat(1001) }))).toContain("memory");
    expect(storyStep.safeParse({ ...complete, memory: "é".repeat(1000) }).success).toBe(true);
  });

  it("reports a missing sharer together with the other errors of the step", () => {
    expect(errorsOf(storyStep.safeParse({ ...complete, own_recipe: false, memory: "corta" }))).toEqual([
      "memory",
      "shared_by",
    ]);
  });
});

describe("firstInvalidStep", () => {
  it("is the first step with an error, or -1 when the recipe can go to review", () => {
    expect(firstInvalidStep(complete)).toBe(-1);
    expect(firstInvalidStep({ ...complete, memory: "" })).toBe(2);
    expect(firstInvalidStep({ ...complete, memory: "", cover: "" })).toBe(1);
    expect(firstInvalidStep({ ...complete, memory: "", region: "" })).toBe(0);
  });

  it("knows the step of each field", () => {
    expect([stepOf("region"), stepOf("cover"), stepOf("memory"), stepOf("status")]).toEqual([0, 1, 2, -1]);
  });
});

describe("savable", () => {
  it("saves drafts with what review would still reject, but not over the server's limits or without a title", () => {
    expect(savable("memory", "corta")).toBe(true);
    expect(savable("ingredients_text", "")).toBe(true);
    expect(savable("memory", "a".repeat(1001))).toBe(false);
    expect(savable("title", " ")).toBe(false);
    expect(savable("prep_minutes", "abc")).toBe(false);
    expect(savable("region", "")).toBe(true);
  });
});
