import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RecipeSteps } from "./RecipeSteps";

describe("RecipeSteps", () => {
  it("titles each item of a numbered list «Paso N», with the step's text below", () => {
    render(<RecipeSteps>{"1. Lava el maíz.\n2. Agrega la carne.\n3. Sirve caliente."}</RecipeSteps>);
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Paso 1",
      "Paso 2",
      "Paso 3",
    ]);
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(items[1]).toHaveTextContent("Paso 2Agrega la carne.");
  });

  it("counts from where the list starts", () => {
    render(<RecipeSteps>{"4. Retira el ajo.\n5. Extrae la carne."}</RecipeSteps>);
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Paso 4",
      "Paso 5",
    ]);
  });

  it("shows instructions that are not a numbered list as written", () => {
    render(<RecipeSteps>{"Mezcla todo y hornea.\n\n- sal\n- pimienta"}</RecipeSteps>);
    expect(screen.getByText("Mezcla todo y hornea.")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  });
});
