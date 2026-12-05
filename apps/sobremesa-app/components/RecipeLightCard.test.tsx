import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Term, User } from "@sobremesa/shared";
import es from "@/messages/es.json";
import type { RecipeCardData } from "./RecipeCard";
import { RecipeLightCard } from "./RecipeLightCard";

const term = (id: string, name: string) => ({ id, name: { es: name }, active: true }) as Term;

const recipe = (over: Partial<RecipeCardData> = {}) =>
  ({
    id: "r1",
    collectionId: "sm_recipes",
    slug: "tamal-rojo",
    title: "Tamal rojo",
    summary: "Un secreto al vapor envuelto en hoja de maíz.",
    cover: "tamal.jpg",
    author: "autora1",
    expand: { author: { name: "Mariana Ortega" }, terms: [term("t1", "Centro"), term("t2", "Salado")] },
    ...over,
  }) as RecipeCardData;

describe("RecipeLightCard", () => {
  it("shows the photo, title, summary and terms, the whole card linking to the recipe", () => {
    render(<RecipeLightCard recipe={recipe()} sizes="20rem" />);
    expect(screen.getByRole("link", { name: "Tamal rojo" })).toHaveAttribute("href", "/recetas/tamal-rojo");
    expect(screen.getByRole("heading", { name: "Tamal rojo" })).toBeInTheDocument();
    expect(screen.getByText("Un secreto al vapor envuelto en hoja de maíz.")).toHaveClass("line-clamp-3");
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Centro", "Salado"]);
    const img = screen.getByRole("img", { name: es["card.photoAlt"].replace("{title}", "Tamal rojo") });
    expect(img.getAttribute("src")).toContain(
      encodeURIComponent("/api/files/sm_recipes/r1/tamal.jpg?thumb=600x400"),
    );
  });

  it("links the author's name to their profile, beside the card's link and not inside it", () => {
    render(<RecipeLightCard recipe={recipe()} sizes="20rem" />);
    const author = screen.getByRole("link", { name: "Mariana Ortega" });
    expect(author).toHaveAttribute("href", "/perfil/autora1");
    expect(screen.getByRole("link", { name: "Tamal rojo" })).not.toContainElement(author);
    expect(author.parentElement?.closest("a")).toBeNull();
  });

  it("signs a cancelled account «Invitadx», as text and not a link to its profile (PRD-20)", () => {
    const author = { name: "Invitadx", deleted: true } as User;
    render(<RecipeLightCard recipe={recipe({ expand: { author } })} sizes="20rem" />);
    expect(screen.getByText(es["author.deleted"]).closest("a")).toBeNull();
    expect(screen.getAllByRole("link")).toHaveLength(1);
  });

  it("leaves out what the recipe lacks: photo, summary, terms and author", () => {
    render(<RecipeLightCard recipe={recipe({ cover: "", summary: "", expand: {} })} sizes="20rem" />);
    expect(screen.getByRole("img", { name: es["card.noPhoto"] })).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.queryByText(/secreto/)).not.toBeInTheDocument();
  });
});
