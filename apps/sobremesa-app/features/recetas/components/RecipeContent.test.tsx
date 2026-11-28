import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render as rtlRender, screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Media } from "@sobremesa/shared";
import { server } from "@/lib/test/msw";
import type { RecipeDetail } from "../queries";
import { RecipeContent } from "./RecipeContent";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

beforeEach(() => {
  server.use(http.get("*/api/sobremesa/stats", () => HttpResponse.json({})));
});

// The heart of RecipeBody reads its count with TanStack Query.
const render = (ui: ReactElement) =>
  rtlRender(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

const recipe = {
  id: "r1",
  collectionId: "sm_recipes",
  title: "Pozole rojo",
  color: "rgba(120, 40, 30, 1)",
  sharer_story: "Carmelita tenía un carácter firme.",
  family_photo: "familia.jpg",
  manuscript_photo: "",
  ingredient_lines: [{ text: "1 kg de maíz pozolero" }],
  instructions: "Cocer el maíz.",
  gallery: ["mesa.jpg"],
} as RecipeDetail;
const media = [{ id: "m1", collectionId: "sm_media", file: "olla.webp", description: "" }] as Media[];

describe("RecipeContent", () => {
  it("paints the page with the recipe's color and shows hero, story, body and gallery in order", () => {
    const { container } = render(<RecipeContent recipe={recipe} storyMedia={media} />);
    const article = container.querySelector("article")!;
    expect(article.style.getPropertyValue("--color-receta-panel")).toBe("rgba(120, 40, 30, 1)");
    const story = screen.getByRole("region", { name: "La historia de quien compartió Pozole rojo" });
    expect(story).toHaveTextContent("Carmelita tenía un carácter firme.");
    expect(
      within(story).getByRole("img", { name: "Foto de la familia que compartió Pozole rojo" }),
    ).toBeVisible();
    expect(within(story).getByRole("img", { name: "Foto 1 de la historia de Pozole rojo" })).toBeVisible();
    const ingredients = screen.getByRole("region", { name: "Ingredientes" });
    expect(ingredients).toHaveTextContent("maíz pozolero");
    expect(screen.getByRole("region", { name: "Preparación" })).toHaveTextContent("Cocer el maíz.");
    const gallery = screen.getByRole("heading", { name: "Galería" }).closest("section")!;
    const sections = [screen.getByRole("banner"), story, ingredients, gallery];
    sections.slice(1).forEach((s, i) => {
      expect(sections[i].compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
  });

  it("puts children on the content's background and `after` below it", () => {
    const { container } = render(
      <RecipeContent recipe={recipe} storyMedia={[]} after={<p>Relacionadas</p>}>
        <p>Recuerdos</p>
      </RecipeContent>,
    );
    const background = container.querySelector(".receta-fondo")!;
    expect(background).toContainElement(screen.getByText("Recuerdos"));
    expect(background).not.toContainElement(screen.getByText("Relacionadas"));
    expect(container.querySelector("article")).toContainElement(screen.getByText("Relacionadas"));
  });

  it("keeps the default color when the recipe has none", () => {
    const { container } = render(<RecipeContent recipe={{ ...recipe, color: "" }} storyMedia={[]} />);
    expect(container.querySelector("article")!.style.getPropertyValue("--color-receta-panel")).toBe("");
  });
});
