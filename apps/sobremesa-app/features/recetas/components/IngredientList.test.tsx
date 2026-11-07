import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import es from "@/messages/es.json";
import { IngredientList } from "./IngredientList";

describe("IngredientList", () => {
  it("does not repeat a note the text already has (parser and editor keep it inside the text)", () => {
    render(
      <IngredientList
        lines={[
          { group: "Para decorar", text: "Perejil al gusto", note: "al gusto" },
          { text: "4 chiles guajillo y 2 anchos, desvenados", note: "desvenados" },
          { text: "6 chiles poblanos escalfados (sin piel y desvenados).", note: "sin piel y desvenados)." },
        ]}
      />,
    );
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "4 chiles guajillo y 2 anchos, desvenados",
      "6 chiles poblanos escalfados (sin piel y desvenados).",
      "Perejil al gusto",
    ]);
  });

  it("shows a note the text lacks (the importer leaves it out of the text)", () => {
    render(<IngredientList lines={[{ text: "2 chiles poblanos", note: "asados y pelados" }]} />);
    expect(screen.getByRole("listitem")).toHaveTextContent("2 chiles poblanos (asados y pelados)");
  });

  it("titles each group and renders nothing without lines", () => {
    const { container, rerender } = render(
      <IngredientList lines={[{ group: "Masa", text: "500 g de harina" }]} />,
    );
    expect(screen.getByRole("heading", { level: 2, name: es["recipe.ingredients"] })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "Masa" })).toBeInTheDocument();
    rerender(<IngredientList lines={null} servings={4} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("says how many people it serves and what it yields, only when the recipe has them", () => {
    const lines = [{ text: "500 g de harina" }];
    const { rerender } = render(<IngredientList lines={lines} servings={6} yield="12 gorditas" />);
    expect(screen.getByText("6 personas")).toBeInTheDocument();
    expect(screen.getByText("Rinde 12 gorditas")).toBeInTheDocument();
    rerender(<IngredientList lines={lines} servings={1} />);
    expect(screen.getByText("1 persona")).toBeInTheDocument();
    expect(screen.queryByText(/Rinde/)).not.toBeInTheDocument();
    rerender(<IngredientList lines={lines} />);
    expect(screen.queryByText(/persona/)).not.toBeInTheDocument();
  });
});
