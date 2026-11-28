import type { Media } from "@sobremesa/shared";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { RecipeDetail } from "../queries";
import { RecipeStory } from "./RecipeStory";

const recipe = (over: Partial<RecipeDetail> = {}) =>
  ({
    id: "r1",
    collectionId: "sm_recipes",
    title: "Pozole rojo",
    sharer_story: "Carmelita tenía un carácter firme.\nY una risa que apuraba el hervor.",
    family_photo: "familia.jpg",
    manuscript_photo: "libreta.jpg",
    ...over,
  }) as RecipeDetail;
const extra = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `m${i + 1}`,
    collectionId: "sm_media",
    file: `m${i + 1}.webp`,
    description: "",
  })) as Media[];

const ALT = [
  "Foto de la familia que compartió Pozole rojo",
  "Manuscrito original de Pozole rojo",
  "Foto 1 de la historia de Pozole rojo",
  "Foto 2 de la historia de Pozole rojo",
  "Foto 3 de la historia de Pozole rojo",
];
const region = () => screen.queryByRole("region", { name: "La historia de quien compartió Pozole rojo" });
const thumbs = () =>
  within(screen.getByRole("list", { name: "Fotos de la historia" })).getAllByRole("button");
const viewer = () => screen.getByRole("dialog", { name: "Fotos de la historia de Pozole rojo" });
const shown = () => within(viewer()).getByRole("img").getAttribute("alt");

describe("RecipeStory", () => {
  it("shows the story as plain text, line breaks kept, with a drop cap", () => {
    render(<RecipeStory recipe={recipe()} media={[]} />);
    const text = screen.getByText(/Carmelita tenía/);
    expect(text.textContent).toBe(recipe().sharer_story);
    expect(text).toHaveClass("whitespace-pre-line", "first-letter:float-left", "first-letter:text-6xl");
  });

  it("shows at most 3 photos: family, manuscript and the first extra one", () => {
    render(<RecipeStory recipe={recipe()} media={extra(3)} />);
    expect(thumbs().map((b) => within(b).getByRole("img").getAttribute("alt"))).toEqual(ALT.slice(0, 3));
  });

  it("is left out without a story and without photos", () => {
    render(
      <RecipeStory
        recipe={recipe({ sharer_story: "  ", family_photo: "", manuscript_photo: "" })}
        media={[]}
      />,
    );
    expect(region()).not.toBeInTheDocument();
  });

  it("shows only the photos when there is no text, and only the text when there are no photos", () => {
    const { unmount } = render(<RecipeStory recipe={recipe({ sharer_story: "" })} media={[]} />);
    expect(region()).toBeInTheDocument();
    expect(thumbs()).toHaveLength(2);
    expect(within(region()!).queryByText(/Carmelita/)).not.toBeInTheDocument();
    unmount();
    render(<RecipeStory recipe={recipe({ family_photo: "", manuscript_photo: "" })} media={[]} />);
    expect(screen.getByText(/Carmelita/)).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Fotos de la historia" })).not.toBeInTheDocument();
  });

  it("opens the viewer on the photo clicked and goes through all of them with the arrows and the keys", async () => {
    const user = userEvent.setup();
    render(<RecipeStory recipe={recipe()} media={extra(3)} />);
    await user.click(thumbs()[1]);
    expect(shown()).toBe(ALT[1]);
    expect(within(viewer()).getByText("Foto 2 de 5")).toBeInTheDocument();
    for (const alt of [ALT[2], ALT[3], ALT[4], ALT[0]]) {
      await user.click(within(viewer()).getByRole("button", { name: "Foto siguiente" }));
      expect(shown()).toBe(alt);
    }
    await user.click(within(viewer()).getByRole("button", { name: "Foto anterior" }));
    expect(shown()).toBe(ALT[4]);
    await user.keyboard("{ArrowRight}");
    expect(shown()).toBe(ALT[0]);
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(shown()).toBe(ALT[3]);
  });

  it("closes with Escape and gives focus back to the thumb that opened it", async () => {
    const user = userEvent.setup();
    render(<RecipeStory recipe={recipe()} media={extra(1)} />);
    await user.click(thumbs()[2]);
    await user.keyboard("{ArrowRight}");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(thumbs()[2]).toHaveFocus();
  });
});
