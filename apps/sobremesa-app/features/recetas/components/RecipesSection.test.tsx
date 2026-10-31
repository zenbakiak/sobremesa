import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import es from "@/messages/es.json";
import type { RecipeCardData } from "@/components/RecipeCard";
import { RecipesSection } from "./RecipesSection";

describe("RecipesSection", () => {
  it("shows the empty state without recipes", () => {
    render(<RecipesSection recipes={[]} />);
    expect(screen.getByRole("heading", { level: 2, name: es["home.recipesTitle"] })).toBeInTheDocument();
    expect(screen.getByText(es["home.recipesEmpty"])).toBeInTheDocument();
    expect(screen.queryByRole("group")).not.toBeInTheDocument();
  });

  it("shows the carousel with recipes", () => {
    const recipe = {
      id: "r1",
      collectionId: "c",
      slug: "caldo",
      title: "Caldo",
      cover: "",
    } as RecipeCardData;
    render(<RecipesSection recipes={[recipe]} />);
    expect(screen.getByRole("group", { name: es["home.recipesTitle"] })).toBeInTheDocument();
    expect(screen.queryByText(es["home.recipesEmpty"])).not.toBeInTheDocument();
  });
});
