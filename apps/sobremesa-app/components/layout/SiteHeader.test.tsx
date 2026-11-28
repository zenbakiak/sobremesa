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
  it("links the logo, sections, search and the book icon to the author's recipes", () => {
    render(<SiteHeader search={search} />);
    expect(screen.getByRole("link", { name: es["site.name"] })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: es["nav.memories"] })).toHaveAttribute("href", "/memorias");
    expect(screen.getByRole("link", { name: es["nav.about"] })).toHaveAttribute("href", "/nuestra-historia");
    expect(screen.getByRole("link", { name: es["nav.search"] })).toHaveAttribute("href", "/buscar");
    expect(screen.getByRole("link", { name: es["nav.write"] })).toHaveAttribute(
      "href",
      "/plataforma/recetas",
    );
  });

  it("opens the full navigation in a sheet", async () => {
    render(<SiteHeader search={search} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: es["nav.menu"] }));

    const menu = screen.getByRole("dialog", { name: es["nav.menuTitle"] });
    const hrefs = within(menu)
      .getAllByRole("link")
      .map((a) => [a.textContent, a.getAttribute("href")]);
    expect(hrefs).toEqual([
      [es["nav.memories"], "/memorias"],
      [es["nav.recipes"], "/recetas"],
      [es["nav.ourStory"], "/nuestra-historia"],
      [es["nav.ourRecipes"], "/nuestras-recetas"],
      [es["nav.blog"], "/blog"],
      [es["nav.faq"], "/preguntas-frecuentes"],
      [es["nav.contact"], "/preguntas-frecuentes#contacto"],
    ]);
  });
});
