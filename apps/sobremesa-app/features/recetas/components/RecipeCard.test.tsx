import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Term } from "@sobremesa/shared";
import es from "@/messages/es.json";
import type { RecipeCardData } from "../queries";
import { RecipeCard } from "./RecipeCard";

const term = (id: string, name: string) => ({ id, name: { es: name } }) as Term;

const recipe = (over: Partial<RecipeCardData> = {}) =>
  ({
    id: "r1",
    collectionId: "sm_recipes",
    slug: "caldo-de-res",
    title: "Caldo de res",
    cover: "caldo.jpg",
    expand: {
      author: { name: "Mariana Ortega" },
      terms: [
        term("t1", "Receta familiar"),
        term("t2", "Pollo"),
        term("t3", "Recuerdos"),
        term("t4", "Monterrey"),
      ],
    },
    ...over,
  }) as RecipeCardData;

describe("RecipeCard", () => {
  it("links the whole card to the recipe and shows title, author and terms", () => {
    render(<RecipeCard recipe={recipe()} sizes="434px" />);
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "/recetas/caldo-de-res");
    expect(screen.getByRole("heading", { name: "Caldo de res" })).toBeInTheDocument();
    expect(screen.getByText("Mariana Ortega")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "Receta familiar",
      "Pollo",
      "Recuerdos",
      "Monterrey",
    ]);
  });

  it("describes the cover photo", () => {
    render(<RecipeCard recipe={recipe()} sizes="434px" />);
    const img = screen.getByRole("img", { name: es["card.photoAlt"].replace("{title}", "Caldo de res") });
    expect(img.getAttribute("src")).toContain(
      encodeURIComponent("/api/files/sm_recipes/r1/caldo.jpg?thumb=1200x800"),
    );
  });

  it("shows a labelled placeholder without a cover and keeps at most four terms", () => {
    const five = [...(recipe().expand?.terms ?? []), term("t5", "Invierno")];
    render(<RecipeCard recipe={recipe({ cover: "", expand: { terms: five } })} sizes="434px" />);
    expect(screen.getByRole("img", { name: es["card.noPhoto"] })).toBeInTheDocument();
    expect(screen.queryByText("Invierno")).not.toBeInTheDocument();
    expect(screen.queryByText("Mariana Ortega")).not.toBeInTheDocument();
  });
});
