import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import es from "@/messages/es.json";
import type { RelatedRecipe } from "../queries";
import { RelatedRecipes } from "./RelatedRecipes";

const recipe = (over: Partial<RelatedRecipe>): RelatedRecipe => ({
  id: "r2",
  collectionId: "c1",
  title: "Asado de boda norteño",
  slug: "asado-de-boda",
  cover: "asado.jpg",
  label: { key: "guisados", name: { es: "Guisados", en: "Stews" }, color: "#983511" },
  ...over,
});

describe("RelatedRecipes", () => {
  it("is left out when there are no related recipes", () => {
    const { container } = render(<RelatedRecipes recipes={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows the title, the subtitle and a card per recipe linking to it, with its photo and tag", () => {
    render(
      <RelatedRecipes
        recipes={[recipe({}), recipe({ id: "r3", title: "Arroz con leche", slug: "arroz", label: null })]}
      />,
    );
    const band = screen.getByRole("region", { name: es["recipe.related"] });
    expect(within(band).getByText(es["recipe.relatedSubtitle"])).toBeInTheDocument();
    const [asado, arroz] = within(band).getAllByRole("listitem");
    expect(within(asado!).getByRole("link")).toHaveAttribute("href", "/recetas/asado-de-boda");
    expect(within(asado!).getByRole("heading", { level: 3 })).toHaveTextContent("Asado de boda norteño");
    expect(within(asado!).getByRole("img")).toHaveAttribute("alt", expect.stringContaining("Asado de boda"));
    expect(within(asado!).getByText("Guisados")).toHaveStyle({ backgroundColor: "#983511" });
    expect(within(arroz!).queryByText("Guisados")).not.toBeInTheDocument();
  });

  it("paints a tag without a valid color in the recipe's panel color, with light text", () => {
    render(
      <RelatedRecipes
        recipes={[
          recipe({ label: { key: "postres", name: { es: "Postres", en: "Desserts" }, color: "" } }),
          recipe({ id: "r4", label: { key: "x", name: { es: "Raro", en: "Odd" }, color: "red;x" } }),
        ]}
      />,
    );
    for (const name of ["Postres", "Raro"]) {
      const tag = screen.getByText(name);
      expect(tag).toHaveClass("bg-receta-panel", "text-papel");
      expect(tag.getAttribute("style")).toBeNull();
    }
  });

  it("lays up to five cards in a plain band, on a row that scrolls sideways", () => {
    const five = ["a", "b", "c", "d", "e"].map((id) => recipe({ id, slug: id, title: `Receta ${id}` }));
    render(<RelatedRecipes recipes={five} />);
    const band = screen.getByRole("region", { name: es["recipe.related"] });
    expect(band).toHaveClass("bg-relacionadas", "text-relacionadas-tinta");
    expect(band).not.toHaveClass("talavera");
    expect(band).not.toHaveClass("text-white");
    const row = within(band).getByRole("list");
    expect(row).toHaveClass("flex", "overflow-x-auto", "snap-x");
    expect(within(row).getAllByRole("link")).toHaveLength(5);
  });

  it("shows a card without a cover with no image", () => {
    render(<RelatedRecipes recipes={[recipe({ cover: "" })]} />);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3 })).toHaveTextContent("Asado de boda norteño");
  });
});
