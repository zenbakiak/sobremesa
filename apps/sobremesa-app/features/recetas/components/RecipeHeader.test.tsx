import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RecipeDetail } from "../queries";
import { RecipeHeader } from "./RecipeHeader";

const recipe = (over: Partial<RecipeDetail> = {}) =>
  ({
    id: "r1",
    collectionId: "c1",
    title: "Arroz con leche",
    summary: "Un postre de domingo.",
    cover: "arroz.jpg",
    memory: "En la casa de la abuela…",
    author: "autora1",
    prep_minutes: 10,
    cook_minutes: 40,
    ...over,
  }) as RecipeDetail;

const panel = () => screen.getByRole("heading", { level: 1 }).parentElement!;

describe("RecipeHeader", () => {
  it("paints the panel with the recipe's color over the background, not v2's wine and talavera", () => {
    render(<RecipeHeader recipe={recipe()} />);
    expect(panel()).toHaveClass("receta-panel", "text-papel");
    expect(panel()).not.toHaveClass("bg-vino");
    expect(panel()).not.toHaveClass("talavera");
  });

  it("splits photo and panel 594 / 846 on wide screens", () => {
    const { container } = render(<RecipeHeader recipe={recipe()} />);
    expect(container.querySelector("header")).toHaveClass("lg:grid-cols-[minmax(0,594fr)_minmax(0,846fr)]");
  });

  it("makes the cover the button that opens the postcard", () => {
    render(<RecipeHeader recipe={recipe()} />);
    const open = screen.getByRole("button", { name: "Ver la postal de Arroz con leche" });
    expect(within(open).getByRole("img")).toBeInTheDocument();
  });

  it("has no postcard button without a cover", () => {
    render(<RecipeHeader recipe={recipe({ cover: "" })} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("writes the summary, who shared it and the times with wide letter spacing and normal weight", () => {
    render(
      <RecipeHeader recipe={recipe({ expand: { author: { name: "Lully" } } } as Partial<RecipeDetail>)} />,
    );
    expect(screen.getByText("Un postre de domingo.")).toHaveClass("tracking-receta", "md:text-resumen");
    const by = screen.getByRole("link", { name: "Lully" }).parentElement!;
    expect(by).toHaveTextContent("Compartida por Lully");
    expect(by.parentElement).toHaveClass("tracking-receta");
    const times = screen.getByLabelText("Tiempos");
    expect(times).toHaveClass("tracking-receta");
    expect(times).not.toHaveClass("font-semibold");
  });

  it("links who shared it to their profile", () => {
    render(
      <RecipeHeader recipe={recipe({ expand: { author: { name: "Lully" } } } as Partial<RecipeDetail>)} />,
    );
    expect(screen.getByRole("link", { name: "Lully" })).toHaveAttribute("href", "/perfil/autora1");
  });

  it("signs a cancelled account «Invitadx», without a link to a profile that no longer exists (PRD-20)", () => {
    render(
      <RecipeHeader
        recipe={recipe({ expand: { author: { name: "Lully", deleted: true } } } as Partial<RecipeDetail>)}
      />,
    );
    expect(screen.getByText("Compartida por Invitadx")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Invitadx" })).not.toBeInTheDocument();
  });

  it.each([
    ["without shared_by", undefined],
    ["with a blank shared_by", "   "],
  ])("keeps «Compartida por» alone %s", (_, shared_by) => {
    render(
      <RecipeHeader
        recipe={recipe({ shared_by, expand: { author: { name: "Lully" } } } as Partial<RecipeDetail>)}
      />,
    );
    expect(screen.getByRole("link", { name: "Lully" }).parentElement).toHaveTextContent(
      /^Compartida por Lully$/,
    );
  });

  it("adds whose kitchen it comes from when shared_by has text, trimmed and as plain text", () => {
    render(
      <RecipeHeader
        recipe={recipe({
          shared_by: "  Doña Lupita ",
          expand: { author: { name: "Lully" } },
        } as Partial<RecipeDetail>)}
      />,
    );
    expect(screen.getByRole("link", { name: "Lully" }).parentElement).toHaveTextContent(
      /^Compartida por Lully, de la cocina de: Doña Lupita$/,
    );
  });

  it("writes a source a person wrote", () => {
    render(<RecipeHeader recipe={recipe({ source: "Doña Lupe, Linares, 1960" })} />);
    expect(screen.getByText("Fuente: Doña Lupe, Linares, 1960")).toBeInTheDocument();
  });

  it("hides the importer's «Importado de <archivo>» source", () => {
    render(
      <RecipeHeader
        recipe={recipe({
          source: "Importado de receta.docx",
          expand: { author: { name: "Lully" } },
        } as Partial<RecipeDetail>)}
      />,
    );
    expect(screen.getByRole("link", { name: "Lully" })).toBeInTheDocument();
    expect(screen.queryByText(/Fuente/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Importado de/)).not.toBeInTheDocument();
  });

  it("leaves no empty block without an author and with only the importer's source", () => {
    render(<RecipeHeader recipe={recipe({ author: "", source: "Importado de receta.docx" })} />);
    expect(screen.queryByText(/Fuente/)).not.toBeInTheDocument();
    expect(panel().querySelector(".wrap-anywhere")).toBeNull();
  });
});
