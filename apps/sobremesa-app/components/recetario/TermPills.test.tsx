import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import es from "@/messages/es.json";
import type { TermPillsData } from "@/lib/term-pills";
import { TermPills } from "./TermPills";

const pills = (otherCurrent: boolean): TermPillsData => ({
  row: [{ ref: "", name: "Todas", href: "/recetas", current: !otherCurrent }],
  groups: [
    {
      key: "region",
      name: "Región",
      terms: [
        {
          ref: "region:linares",
          name: "Linares",
          href: "/recetas?terms=region:linares",
          current: otherCurrent,
        },
      ],
    },
  ],
  other: { label: otherCurrent ? "Otros: Linares" : "Otros", current: otherCurrent },
});

describe("TermPills", () => {
  it("opens and closes the panel of every taxonomy from Otros", async () => {
    render(<TermPills pills={pills(false)} />);
    const other = screen.getByRole("button", { name: "Otros" });
    expect(other).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("group", { name: es["recipes.allTerms"] })).not.toBeInTheDocument();

    await userEvent.click(other);
    expect(other).toHaveAttribute("aria-expanded", "true");
    const panel = screen.getByRole("group", { name: es["recipes.allTerms"] });
    expect(other).toHaveAttribute("aria-controls", panel.id);
    expect(within(panel).getByRole("heading", { level: 2, name: "Región" })).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: "Linares" })).toHaveAttribute(
      "href",
      "/recetas?terms=region:linares",
    );

    await userEvent.click(other);
    expect(other).toHaveAttribute("aria-expanded", "false");
  });

  it("paints Otros as pressed when the chosen term is outside the row", () => {
    const { rerender } = render(<TermPills pills={pills(false)} />);
    expect(screen.getByRole("button", { name: "Otros" })).toHaveClass("border-recetario-pildora");
    rerender(<TermPills pills={pills(true)} />);
    expect(screen.getByRole("button", { name: "Otros: Linares" })).toHaveClass("bg-recetario-durazno");
  });
});
