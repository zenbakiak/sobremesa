import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import es from "@/messages/es.json";
import type { RecipeCardData } from "@/components/RecipeCard";
import { RecipeCarousel } from "./RecipeCarousel";

const recipes = ["Caldo", "Cabrito", "Machacado"].map(
  (title, i) =>
    ({
      id: `r${i}`,
      collectionId: "sm_recipes",
      slug: title.toLowerCase(),
      title,
      cover: "",
    }) as RecipeCardData,
);

const front = (container: HTMLElement) => container.querySelector('[data-pos="0"]');

describe("RecipeCarousel", () => {
  it("has labelled previous and next buttons that change the card in front", async () => {
    const { container } = render(<RecipeCarousel recipes={recipes} label="Recetas" />);
    expect(front(container)).toHaveTextContent("Caldo");

    await userEvent.click(screen.getByRole("button", { name: es["carousel.next"] }));
    expect(front(container)).toHaveTextContent("Cabrito");

    await userEvent.click(screen.getByRole("button", { name: es["carousel.previous"] }));
    await userEvent.click(screen.getByRole("button", { name: es["carousel.previous"] }));
    expect(front(container)).toHaveTextContent("Machacado");
  });

  it("moves with the arrow keys and leaves only the front card reachable", async () => {
    const { container } = render(<RecipeCarousel recipes={recipes} label="Recetas" />);
    screen.getByRole("button", { name: es["carousel.next"] }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(front(container)).toHaveTextContent("Cabrito");
    expect(front(container)).not.toHaveAttribute("inert");
    expect(container.querySelectorAll("[inert]")).toHaveLength(2);
  });

  it("has no buttons with a single recipe", () => {
    render(<RecipeCarousel recipes={recipes.slice(0, 1)} label="Recetas" />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
