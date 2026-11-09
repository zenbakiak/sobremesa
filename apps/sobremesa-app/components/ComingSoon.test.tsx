import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import es from "@/messages/es.json";
import { ComingSoon, comingSoonMetadata } from "./ComingSoon";

describe("ComingSoon", () => {
  it("renders the section as the page's h1, its intro and the links to the recipes and home", () => {
    render(<ComingSoon id="memorias" title="Memorias" intro="Estamos reuniendo las primeras." />);
    expect(screen.getByRole("heading", { level: 1, name: "Memorias" })).toHaveAttribute("id", "memorias");
    expect(screen.getByText("Estamos reuniendo las primeras.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: es["comingSoon.explore"] })).toHaveAttribute("href", "/recetas");
    expect(screen.getByRole("link", { name: es["comingSoon.home"] })).toHaveAttribute("href", "/");
  });

  it("keeps the page out of the index but lets crawlers follow its links", () => {
    expect(comingSoonMetadata("Memorias", "Intro")).toEqual({
      title: "Memorias",
      description: "Intro",
      robots: { index: false, follow: true },
    });
  });
});
