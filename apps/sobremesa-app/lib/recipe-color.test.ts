import { describe, expect, it } from "vitest";
import { recipeColorStyle } from "./recipe-color";

describe("recipeColorStyle", () => {
  it("sets the panel variable to a valid rgba color, normalized", () => {
    expect(recipeColorStyle("rgba(171, 182, 147, 0.70)")).toEqual({
      "--color-receta-panel": "rgba(171, 182, 147, 0.7)",
    });
    expect(recipeColorStyle(" rgba(0,0,0,1) ")).toEqual({ "--color-receta-panel": "rgba(0, 0, 0, 1)" });
    expect(recipeColorStyle("rgba(10, 20, 30, .5)")).toEqual({
      "--color-receta-panel": "rgba(10, 20, 30, 0.5)",
    });
  });

  it("leaves the default of globals.css when the color is missing or not a valid rgba", () => {
    for (const color of [
      undefined,
      "",
      "#abb693",
      "rgb(1, 2, 3)",
      "rgba(256, 0, 0, 0.7)",
      "rgba(1, 2, 3, 1.5)",
      "rgba(1, 2, 3)",
      "rgba(1, 2, 3, 0.7); background: url(x)",
      42,
    ]) {
      expect(recipeColorStyle(color)).toBeUndefined();
    }
  });
});
