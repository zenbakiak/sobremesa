import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import es from "@/messages/es.json";
import { SiteHeader } from "./SiteHeader";

// The real magnifier (features/busqueda/SearchPanel) is tested on its own; here it's a plain link.
const search = (
  <a href="/buscar" aria-label={es["nav.search"]}>
    ?
  </a>
);

describe("SiteHeader", () => {
  it("links the logo, sections, search and the book icon to a new recipe", () => {
    render(<SiteHeader search={search} />);
    expect(screen.getByRole("link", { name: es["site.name"] })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: es["nav.ourRecipes"] })).toHaveAttribute("href", "/recetas");
    expect(screen.getByRole("link", { name: es["nav.memories"] })).toHaveAttribute("href", "/memorias");
    expect(screen.getByRole("link", { name: es["nav.about"] })).toHaveAttribute("href", "/nosotrxs");
    expect(screen.getByRole("link", { name: es["nav.search"] })).toHaveAttribute("href", "/buscar");
    expect(screen.getByRole("link", { name: es["nav.write"] })).toHaveAttribute(
      "href",
      "/plataforma/recetas/new",
    );
  });

  it("opens the full navigation in a sheet from a button hidden where the links show", async () => {
    render(<SiteHeader search={search} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    const trigger = screen.getByRole("button", { name: es["nav.menu"] });
    expect(trigger).toHaveClass("lg:hidden");
    expect(screen.getByRole("link", { name: es["nav.ourRecipes"] })).toHaveClass("hidden", "lg:inline");
    await userEvent.click(trigger);

    const menu = screen.getByRole("dialog", { name: es["nav.menuTitle"] });
    const hrefs = within(menu)
      .getAllByRole("link")
      .map((a) => [a.textContent, a.getAttribute("href")]);
    expect(hrefs).toEqual([
      [es["nav.memories"], "/memorias"],
      [es["nav.about"], "/nosotrxs"],
      [es["nav.ourRecipes"], "/recetas"],
      [es["nav.blog"], "/blog"],
      [es["nav.faq"], "/preguntas-frecuentes"],
      [es["nav.contact"], "/preguntas-frecuentes#contacto"],
    ]);
    expect(es["nav.about"]).toBe("Nosotrxs");
    expect(within(menu).queryByText(/nuestra historia|nosotros/i)).not.toBeInTheDocument();
  });
});
