import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import es from "@/messages/es.json";
import { RECIPES } from "../kinds";
import { MyListToolbar } from "./MyListToolbar";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

afterEach(() => replace.mockReset());

describe("MyListToolbar", () => {
  it("puts the search in the URL once typing stops, back at page 1 and keeping the status", async () => {
    render(<MyListToolbar kind={RECIPES} state={{ q: "", status: "draft", page: 3 }} />);
    await userEvent.type(screen.getByLabelText(es["myRecipes.search"]), "pan de elote");
    expect(replace).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith("/plataforma/recetas?q=pan+de+elote&estado=borrador", {
        scroll: false,
      }),
    );
    expect(replace).toHaveBeenCalledTimes(1);
  });

  it("does not navigate when the URL already has the search", async () => {
    render(<MyListToolbar kind={RECIPES} state={{ q: "pan", status: "", page: 2 }} />);
    expect(screen.getByLabelText(es["myRecipes.search"])).toHaveValue("pan");
    await new Promise((r) => setTimeout(r, 500));
    expect(replace).not.toHaveBeenCalled();
  });

  it("links each status filter with the search, from page 1, and marks the current one", () => {
    render(<MyListToolbar kind={RECIPES} state={{ q: "pan", status: "in_review", page: 2 }} />);
    const nav = screen.getByRole("navigation", { name: es["myRecipes.status"] });
    const links = within(nav)
      .getAllByRole("link")
      .map((a) => [a.textContent, a.getAttribute("href"), a.getAttribute("aria-current")]);
    expect(links).toEqual([
      [es["myRecipes.all"], "/plataforma/recetas?q=pan", null],
      [es["recipeStatus.draft"], "/plataforma/recetas?q=pan&estado=borrador", null],
      [es["recipeStatus.in_review"], "/plataforma/recetas?q=pan&estado=en-revision", "page"],
      [es["recipeStatus.published"], "/plataforma/recetas?q=pan&estado=publicada", null],
      [es["recipeStatus.archived"], "/plataforma/recetas?q=pan&estado=archivada", null],
    ]);
  });

  it("offers to add a recipe", () => {
    render(<MyListToolbar kind={RECIPES} state={{ q: "", status: "", page: 1 }} />);
    expect(screen.getByRole("link", { name: es["myRecipes.add"] })).toHaveAttribute(
      "href",
      "/plataforma/recetas/new",
    );
  });
});
