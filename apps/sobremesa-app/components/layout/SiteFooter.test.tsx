import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import es from "@/messages/es.json";
import { SiteFooter } from "./SiteFooter";

function links(title: string) {
  return within(screen.getByRole("region", { name: title }))
    .getAllByRole("link")
    .map((a) => [a.textContent, a.getAttribute("href")]);
}

describe("SiteFooter", () => {
  it("shows the logo, motto and both link columns", () => {
    render(<SiteFooter />);
    expect(screen.getByRole("link", { name: es["site.name"] })).toHaveAttribute("href", "/");
    expect(screen.getByText(es["site.motto"])).toBeInTheDocument();
    expect(es["footer.aboutUs"]).toBe("Sobre nosotrxs");
    expect(links(es["footer.aboutUs"])).toEqual([
      [es["nav.about"], "/nosotrxs"],
      [es["nav.ourRecipes"], "/nuestras-recetas"],
      [es["nav.blog"], "/blog"],
    ]);
    expect(links(es["footer.support"])).toEqual([
      [es["nav.faq"], "/preguntas-frecuentes"],
      [es["nav.contact"], "/preguntas-frecuentes#contacto"],
    ]);
  });

  it("keeps the illustration out of the accessibility tree", () => {
    render(<SiteFooter />);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });
});
