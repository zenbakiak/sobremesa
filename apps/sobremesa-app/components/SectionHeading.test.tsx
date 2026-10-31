import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SectionHeading } from "./SectionHeading";

describe("SectionHeading", () => {
  it("renders a level-2 title and a regular subtitle by default", () => {
    render(<SectionHeading id="s" title="Título" subtitle="Subtítulo" />);
    expect(screen.getByRole("heading", { level: 2, name: "Título" })).toHaveAttribute("id", "s");
    expect(screen.getByText("Subtítulo")).toHaveClass("font-normal");
  });

  it("can set the subtitle in medium", () => {
    render(<SectionHeading id="s" title="Título" subtitle="Subtítulo" subtitleWeight="medium" />);
    expect(screen.getByText("Subtítulo")).toHaveClass("font-medium");
    expect(screen.getByText("Subtítulo")).not.toHaveClass("font-normal");
  });

  it("can be the page's h1", () => {
    render(<SectionHeading as="h1" id="s" title="Recetas" subtitle="Subtítulo" />);
    expect(screen.getByRole("heading", { level: 1, name: "Recetas" })).toHaveAttribute("id", "s");
  });
});
