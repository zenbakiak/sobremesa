import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { NutritionFacts } from "@sobremesa/shared";
import es from "@/messages/es.json";
import { NutritionDialog } from "./NutritionDialog";

const facts: NutritionFacts = {
  per_serving: { kcal: 637 },
  per_100g: { kcal: 310 },
  total_g: 1650,
  servings: 8,
  counted: 9,
  quantified: 10,
  missing: ["Sal al gusto"],
};

describe("NutritionDialog", () => {
  it("opens the server's table in a titled dialog; Escape closes it and gives focus back to the link", async () => {
    render(<NutritionDialog facts={facts} manual={false} />);
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    const open = screen.getByRole("button", { name: es["nutrition.open"] });

    await userEvent.click(open);
    const dialog = screen.getByRole("dialog", { name: es["nutrition.title"] });
    const energy = within(dialog).getByRole("row", { name: new RegExp(`^${es["nutrient.kcal"]}`) });
    expect(
      within(energy)
        .getAllByRole("cell")
        .map((c) => c.textContent),
    ).toEqual(["637 kcal", "310 kcal"]);
    expect(within(dialog).getByText(/Sin calcular: Sal al gusto\./)).toBeInTheDocument();

    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(open).toHaveFocus();
  });

  it("renders nothing without values", () => {
    const { container } = render(
      <NutritionDialog facts={{ ...facts, per_serving: {}, per_100g: {} }} manual={false} />,
    );
    expect(container).toBeEmptyDOMElement();
    render(<NutritionDialog facts={null} manual={false} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
