import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { stop } from "@/features/voz/useSpeech";
import { mockAudio, mp3 } from "@/lib/test/audio";
import type { RecipeDetail } from "../queries";
import { RecipeBody } from "./RecipeBody";

afterEach(() => {
  stop();
  vi.restoreAllMocks();
});

const recipe = (over: Partial<RecipeDetail> = {}) =>
  ({
    id: "r1",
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

  it("has no button at all without audio", () => {
    render(<RecipeBody recipe={recipe()} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
