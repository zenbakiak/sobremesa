import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render as rtlRender, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NutritionFacts } from "@sobremesa/shared";
import { stop } from "@/features/voz/useSpeech";
import es from "@/messages/es.json";
import { mockAudio, mp3 } from "@/lib/test/audio";
import { server } from "@/lib/test/msw";
import type { RecipeDetail } from "../queries";
import { RecipeBody } from "./RecipeBody";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

beforeEach(() => {
  server.use(
    http.get("*/api/sobremesa/stats", () =>
      HttpResponse.json({ "recipes/r1": { impressions: 0, views: 0, likes: 5, liked: false } }),
    ),
  );
});

afterEach(() => {
  stop();
  vi.restoreAllMocks();
});

// The heart reads its count with TanStack Query.
const render = (ui: ReactElement) =>
  rtlRender(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

const nutrition: NutritionFacts = {
  per_serving: { kcal: 637 },
  per_100g: { kcal: 310 },
  total_g: 1650,
  servings: 8,
  counted: 9,
  quantified: 10,
  missing: [],
};

const ingredientsColumn = () => screen.getByRole("region", { name: "Ingredientes" }).parentElement!;

const recipe = (over: Partial<RecipeDetail> = {}) =>
  ({
    id: "r1",
    slug: "atole",
    ingredient_lines: [{ text: "1 tz de leche" }],
    instructions: "1. Hierve la leche.\n2. Agrega ½ tz de azúcar.",
    story: "Mi abuela.\n\n#### En Linares\n\nSe hacía en cazo.\n\n#### Hoy\n\nEn olla.",
    ...over,
  }) as RecipeDetail;

describe("RecipeBody", () => {
  it("▶ by Preparación plays the preparation MP3", async () => {
    const audio = mockAudio();
    render(<RecipeBody recipe={recipe()} audio={{ preparation: mp3("prep") }} />);
    const title = screen.getByRole("heading", { level: 2, name: "Preparación" });
    expect(title).toHaveClass("md:text-titulo-seccion"); // v3: upright, ~40 px
    expect(title).not.toHaveClass("italic");
    await userEvent.click(screen.getByRole("button", { name: "Escuchar Preparación" }));
    expect(audio.played()).toEqual([mp3("prep")]);
  });

  it("puts a ▶ on each #### of the story that has its MP3 (h4:story:<n>), not on the story's title", async () => {
    const audio = mockAudio();
    render(<RecipeBody recipe={recipe()} audio={{ "h4:story:2": mp3("hoy") }} />);
    expect(screen.queryByRole("button", { name: "Escuchar La historia" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Escuchar En Linares" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Escuchar Hoy" }));
    expect(audio.played()).toEqual([mp3("hoy")]);
  });

  it("playing a section stops the other one, which goes back to ▶", async () => {
    mockAudio();
    render(<RecipeBody recipe={recipe()} audio={{ ingredients: mp3("ing"), "step:1": mp3("s1") }} />);
    await userEvent.click(screen.getByRole("button", { name: "Escuchar Ingredientes" }));
    await userEvent.click(screen.getByRole("button", { name: "Escuchar Paso 1" }));
    expect(screen.getByRole("button", { name: "Escuchar Ingredientes" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(screen.getAllByRole("button", { name: "Detener" })).toHaveLength(1);
  });

  it("has no ▶ at all without audio", () => {
    render(<RecipeBody recipe={recipe()} />);
    expect(screen.queryByRole("button", { name: /^Escuchar/ })).not.toBeInTheDocument();
  });

  it("puts the heart and Guardar at the end of Preparación's title row, by its ▶", async () => {
    render(<RecipeBody recipe={recipe()} audio={{ preparation: mp3("prep") }} />);
    const row = screen.getByRole("heading", { level: 2, name: "Preparación" }).parentElement!.parentElement!;
    const heart = within(row).getByRole("button", { name: es["stats.like"] });
    const save = within(row).getByRole("button", { name: es["album.save"] });
    expect(within(row).getByRole("button", { name: "Escuchar Preparación" })).toBeInTheDocument();
    expect(row.lastElementChild).toHaveClass("ml-auto");
    expect(row.lastElementChild).toContainElement(heart);
    expect(row.lastElementChild).toContainElement(save);
    expect(save).toHaveAttribute("aria-pressed", "false");
    await waitFor(() => expect(heart).toHaveAccessibleDescription("5 corazones"));
  });

  it("without steps, still has its heart and Guardar, in the second column", () => {
    render(<RecipeBody recipe={recipe({ instructions: "" })} />);
    expect(screen.queryByRole("heading", { name: "Preparación" })).not.toBeInTheDocument();
    const heart = screen.getByRole("button", { name: es["stats.like"] });
    expect(ingredientsColumn()).not.toContainElement(heart);
    expect(ingredientsColumn()).not.toContainElement(screen.getByRole("button", { name: es["album.save"] }));
  });

  it("without a session, Guardar goes to sign in and back to the recipe", async () => {
    window.history.replaceState(null, "", "/recetas/cabrito");
    render(<RecipeBody recipe={recipe()} />);
    await userEvent.click(screen.getByRole("button", { name: es["album.save"] }));
    expect(push).toHaveBeenCalledWith("/entrar?next=%2Frecetas%2Fcabrito");
    window.history.replaceState(null, "", "/");
  });

  it("ends the ingredients column with the link to the nutrition facts, not the table itself", async () => {
    render(<RecipeBody recipe={recipe({ nutrition, nutrition_manual: false })} />);
    const column = ingredientsColumn();
    const open = within(column).getByRole("button", { name: es["nutrition.open"] });
    expect(column.lastElementChild).toBe(open);
    expect(within(column).queryByRole("table", { hidden: true })).not.toBeInTheDocument();

    await userEvent.click(open);
    const dialog = screen.getByRole("dialog", { name: es["nutrition.title"] });
    expect(within(dialog).getByRole("table")).toBeInTheDocument();
    expect(within(dialog).getByText(/Estimación con 9 de 10/)).toBeInTheDocument();
  });

  it("closes the recipe with the nutrition table for paper only, after the story", () => {
    const { container } = render(<RecipeBody recipe={recipe({ nutrition, nutrition_manual: false })} />);
    const printed = screen.getByRole("region", { name: es["nutrition.title"] });
    expect(printed).toHaveClass("hidden", "print:flex");
    expect(within(printed).getByRole("table")).toBeInTheDocument();
    expect(container.lastElementChild).toBe(printed);
  });

  it("has no nutrition link nor printed table without nutrition facts", () => {
    render(<RecipeBody recipe={recipe({ nutrition: null, nutrition_manual: false })} />);
    expect(screen.queryByRole("button", { name: es["nutrition.open"] })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: es["nutrition.title"] })).not.toBeInTheDocument();
  });

  it("puts Imprimir receta after the heart and Guardar, with steps or without", () => {
    for (const instructions of ["1. Hierve la leche.", ""]) {
      const { unmount } = render(<RecipeBody recipe={recipe({ instructions })} />);
      const names = screen.getAllByRole("button").map((b) => b.getAttribute("aria-label"));
      expect(names.slice(-3)).toEqual([es["stats.like"], es["album.save"], es["recipe.print"]]);
      unmount();
    }
  });

  it("no longer ends the steps with «Pegar un recuerdo»: it has its own band since PRD-18", () => {
    render(<RecipeBody recipe={recipe()} />);
    expect(screen.queryByRole("link", { name: "Pegar un recuerdo" })).not.toBeInTheDocument();
  });
});
