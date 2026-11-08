import { render, screen, within } from "@testing-library/react";
import type { Recipe } from "@sobremesa/shared";
import { describe, expect, it } from "vitest";
import es from "@/messages/es.json";
import { RecipeTimes } from "./RecipeTimes";

const recipe = (prep_minutes: number, cook_minutes: number) => ({ prep_minutes, cook_minutes }) as Recipe;

describe("RecipeTimes", () => {
  it("shows one cell per known time, each with its icon", () => {
    render(<RecipeTimes recipe={recipe(45, 50)} />);
    const bar = screen.getByLabelText(es["recipe.times"]);
    expect(
      within(bar)
        .getAllByRole("term")
        .map((dt) => dt.textContent),
    ).toEqual(["Preparación", "Cocción", "Tiempo total"]);
    expect(within(bar).getAllByRole("definition").at(-1)).toHaveTextContent("1 h y 35 min");
    expect(bar.querySelectorAll("svg")).toHaveLength(3);
  });

  it("renders nothing without times", () => {
    const { container } = render(<RecipeTimes recipe={recipe(0, 0)} />);
    expect(container).toBeEmptyDOMElement();
  });
});
