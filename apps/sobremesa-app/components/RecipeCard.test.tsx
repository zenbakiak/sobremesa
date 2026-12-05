import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Term, User } from "@sobremesa/shared";
import es from "@/messages/es.json";
import { RecipeCard, type RecipeCardData } from "./RecipeCard";

const term = (id: string, name: string) => ({ id, name: { es: name }, active: true }) as Term;

const recipe = (over: Partial<RecipeCardData> = {}) =>
  ({
    id: "r1",
    collectionId: "sm_recipes",
    slug: "caldo-de-res",
    title: "Caldo de res",
    cover: "caldo.jpg",
    author: "autora1",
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
    const link = screen.getByRole("link", { name: "Caldo de res" });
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

  it("leaves out inactive terms and those of a hidden taxonomy", () => {
    const hidden = { ...term("t2", "Pollo"), expand: { taxonomy: { hidden: true } } } as Term;
    const terms = [term("t1", "Receta familiar"), hidden, { ...term("t3", "Recuerdos"), active: false }];
    render(<RecipeCard recipe={recipe({ expand: { terms } })} sizes="434px" />);
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Receta familiar"]);
  });

  it("links the author's name to their profile, beside the card's link and not inside it", () => {
    render(<RecipeCard recipe={recipe()} sizes="434px" />);
    const author = screen.getByRole("link", { name: "Mariana Ortega" });
    expect(author).toHaveAttribute("href", "/perfil/autora1");
    const card = screen.getByRole("link", { name: "Caldo de res" });
    expect(card).not.toContainElement(author);
    expect(author.parentElement?.closest("a")).toBeNull();
  });

  it("signs a cancelled account «Invitadx», as text and not a link to its profile (PRD-20)", () => {
    const author = { name: "Mariana Ortega", deleted: true } as User;
    render(<RecipeCard recipe={recipe({ expand: { author } })} sizes="434px" />);
    expect(screen.getByText(es["author.deleted"])).toBeInTheDocument();
    expect(screen.queryByText("Mariana Ortega")).not.toBeInTheDocument();
    expect(screen.getAllByRole("link")).toHaveLength(1); // only the card's
    expect(document.querySelector('a[href^="/perfil/"]')).toBeNull();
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

  const card = () => screen.getByRole("link", { name: "Caldo de res" }).parentElement!;
  const hue = () => card().querySelector('[data-slot="hue"]');

  it("paints the band with the recipe's color, featured or not", () => {
    for (const featured of [false, true]) {
      const { unmount } = render(
        <RecipeCard
          recipe={recipe({ color: "rgba(171, 182, 147, 0.70)" })}
          featured={featured}
          sizes="434px"
        />,
      );
      expect(card().style.getPropertyValue("--color-receta-panel")).toBe("rgba(171, 182, 147, 0.7)");
      expect(hue()).toHaveClass("from-receta-panel", "to-receta-panel/50");
      expect(hue()).not.toHaveClass("from-banda-ambar-desde");
      expect(hue()).not.toHaveClass("from-banda-salvia-desde");
      unmount();
    }
  });

  it("keeps amber on the featured card and sage on the rest without a valid color", () => {
    for (const color of [undefined, "", "#abb693", "rgba(256, 0, 0, 0.7)"]) {
      for (const [featured, tone] of [
        [true, "from-banda-ambar-desde"],
        [false, "from-banda-salvia-desde"],
      ] as const) {
        const { unmount } = render(
          <RecipeCard recipe={recipe({ color })} featured={featured} sizes="434px" />,
        );
        expect(card().style.getPropertyValue("--color-receta-panel")).toBe("");
        expect(hue()).toHaveClass(tone);
        expect(hue()).not.toHaveClass("from-receta-panel");
        unmount();
      }
    }
  });
});
