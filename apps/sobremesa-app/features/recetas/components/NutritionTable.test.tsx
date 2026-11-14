import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { NutritionFacts } from "@sobremesa/shared";
import es from "@/messages/es.json";
import { NutritionTable } from "./NutritionTable";

const facts = (over: Partial<NutritionFacts> = {}): NutritionFacts => ({
  per_serving: { kcal: 637, protein: 13.94, sodium_mg: 102 },
  per_100g: { kcal: 310, protein: 6.8 },
  total_g: 1650,
  servings: 8,
  counted: 9,
  quantified: 10,
  missing: [],
  ...over,
});

const row = (name: string) => screen.getByRole("row", { name: new RegExp(`^${name}`) });

describe("NutritionTable", () => {
  it("shows the server's values per serving and per 100 g, with a dash for unknown ones", () => {
    render(<NutritionTable facts={facts()} manual={false} />);
    expect(screen.getByRole("heading", { name: es["nutrition.title"] })).toBeInTheDocument();
    const energy = within(row(es["nutrient.kcal"])).getAllByRole("cell");
    expect(energy.map((c) => c.textContent)).toEqual(["637 kcal", "310 kcal"]);
    expect(within(row(es["nutrient.protein"])).getAllByRole("cell")[0]).toHaveTextContent("13.9 g");
    expect(
      within(row(es["nutrient.sodium_mg"]))
        .getAllByRole("cell")
        .map((c) => c.textContent),
    ).toEqual(["102 mg", "—"]);
    expect(screen.getByText(/Estimación con 9 de 10 ingredientes\./)).toBeInTheDocument();
    expect(screen.queryByText(/Sin calcular/)).not.toBeInTheDocument();
  });

  it("lists the lines the server could not count", () => {
    render(
      <NutritionTable facts={facts({ missing: ["Sal al gusto", "1 manojo de cilantro"] })} manual={false} />,
    );
    expect(screen.getByText(/Sin calcular: Sal al gusto · 1 manojo de cilantro\./)).toBeInTheDocument();
  });

  it("only shows the columns it has", () => {
    render(<NutritionTable facts={facts({ per_100g: {} })} manual={false} />);
    expect(screen.getAllByRole("columnheader").map((c) => c.textContent)).toEqual([
      es["nutrition.nutrient"],
      es["nutrition.perServing"],
    ]);
  });

  it("says when the table was set by hand instead of the coverage", () => {
    render(<NutritionTable facts={facts({ missing: ["Sal"] })} manual />);
    expect(screen.getByText(es["nutrition.manual"])).toBeInTheDocument();
    expect(screen.queryByText(/Sin calcular/)).not.toBeInTheDocument();
  });

  it("starts closed on phones, shown by CSS from lg, and its title opens and closes it", async () => {
    render(<NutritionTable facts={facts()} manual={false} />);
    const toggle = screen.getByRole("button", { name: es["nutrition.title"] });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveClass("lg:hidden");
    const content = document.getElementById(toggle.getAttribute("aria-controls")!)!;
    expect(content).toHaveClass("hidden", "lg:flex");
    expect(content).toContainElement(screen.getByRole("table", { hidden: true }));
    expect(content).toContainElement(screen.getByText(es["nutrition.disclaimer"]));
    expect(content).toContainElement(screen.getByText(/Estimación con 9 de 10/));

    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(content).not.toHaveClass("hidden");

    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(content).toHaveClass("hidden");
  });

  it("renders nothing without values", () => {
    const { container } = render(
      <NutritionTable facts={facts({ per_serving: {}, per_100g: {} })} manual={false} />,
    );
    expect(container).toBeEmptyDOMElement();
    render(<NutritionTable facts={null} manual={false} />);
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
