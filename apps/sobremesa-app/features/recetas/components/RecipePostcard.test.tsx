import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { RecipePostcard } from "./RecipePostcard";

const memory = "En la casa de la abuela, el domingo no empezaba en la mesa.";

const open = async (over: { region?: string; memory?: string } = {}) => {
  render(
    <RecipePostcard
      title="El arroz con leche de la abuela Elena"
      cover="http://pb.test/api/files/c1/r1/arroz.jpg"
      region="Montemorelos, Nuevo León"
      memory={memory}
      {...over}
    >
      <span>portada</span>
    </RecipePostcard>,
  );
  await userEvent.click(
    screen.getByRole("button", { name: "Ver la postal de El arroz con leche de la abuela Elena" }),
  );
  return screen.getByRole("dialog", { name: "Postal de El arroz con leche de la abuela Elena" });
};

/** The flip button of the face that shows (the other face is inert). */
const flipButton = (dialog: HTMLElement) => {
  const shown = within(dialog)
    .getAllByRole("button", { name: "Voltear la postal" })
    .filter((b) => !b.closest("[inert]"));
  expect(shown).toHaveLength(1);
  return shown[0]!;
};

describe("RecipePostcard", () => {
  it("opens on its front: the cover, the title and «municipio, estado» handwritten", async () => {
    const dialog = await open();
    expect(within(dialog).getByRole("img")).toHaveAttribute(
      "alt",
      expect.stringContaining("El arroz con leche"),
    );
    const title = within(dialog).getByText("El arroz con leche de la abuela Elena");
    expect(title.closest(".postal-frente")).toHaveClass("font-postal");
    expect(within(dialog).getByText("Montemorelos, Nuevo León")).toHaveClass("postal-region");
  });

  it("writes only the state when that is all the region has", async () => {
    const dialog = await open({ region: "Nuevo León" });
    expect(within(dialog).getByText("Nuevo León")).toHaveClass("postal-region");
  });

  it("turns over to the memory and back, telling it with aria-pressed", async () => {
    const dialog = await open();
    const memoryArea = within(dialog).getByRole("region", { name: "Memoria de quien compartió la receta" });
    expect(memoryArea.closest(".postal-cara")).toHaveAttribute("inert");
    expect(flipButton(dialog)).toHaveAttribute("aria-pressed", "false");

    await userEvent.click(flipButton(dialog));
    expect(dialog.querySelector(".postal-giro")).toHaveAttribute("data-volteada", "true");
    expect(memoryArea.closest(".postal-cara")).not.toHaveAttribute("inert");
    expect(memoryArea).toHaveTextContent(`“${memory}”`);
    expect(within(dialog).getByText("Tarjeta Postal")).toBeInTheDocument();
    expect(within(dialog).getByText("Carte Postale")).toHaveAttribute("lang", "fr");
    expect(flipButton(dialog)).toHaveAttribute("aria-pressed", "true");
    expect(flipButton(dialog)).toHaveFocus();

    await userEvent.click(flipButton(dialog));
    expect(dialog.querySelector(".postal-giro")).toHaveAttribute("data-volteada", "false");
    expect(flipButton(dialog)).toHaveAttribute("aria-pressed", "false");
  });

  it("scrolls a long memory inside the card, focusable by keyboard", async () => {
    const dialog = await open();
    const memoryArea = within(dialog).getByRole("region", { name: "Memoria de quien compartió la receta" });
    expect(memoryArea).toHaveClass("overflow-y-auto", "font-postal", "text-postal-tinta");
    expect(memoryArea).toHaveAttribute("tabindex", "0");
  });

  it("has no flip button nor back without a memory", async () => {
    const dialog = await open({ memory: "  " });
    expect(within(dialog).queryByRole("button", { name: "Voltear la postal" })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole("region")).not.toBeInTheDocument();
    expect(within(dialog).getByText("El arroz con leche de la abuela Elena")).toBeInTheDocument();
  });

  it("closes with Esc", async () => {
    await open();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("closes with its close button, and opens again on its front", async () => {
    let dialog = await open();
    await userEvent.click(flipButton(dialog));
    await userEvent.click(within(dialog).getByRole("button", { name: "Cerrar" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /^Ver la postal/ }));
    dialog = screen.getByRole("dialog");
    expect(dialog.querySelector(".postal-giro")).toHaveAttribute("data-volteada", "false");
  });
});
