import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import es from "@/messages/es.json";
import { AlbumHeader } from "./AlbumHeader";
import { KindFilters } from "./KindFilters";

const BASE = "/recetas/caldo-de-verduras/memorias";

describe("KindFilters", () => {
  it("links every kind to its address and marks the active one", () => {
    render(<KindFilters base={BASE} active="frases" />);
    const nav = screen.getByRole("navigation", { name: es["album.filters"] });
    const links = within(nav).getAllByRole("link");
    expect(links.map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["Todo", BASE],
      ["Memorias", `${BASE}?tipo=memorias`],
      ["Poemas", `${BASE}?tipo=poemas`],
      ["Frases", `${BASE}?tipo=frases`],
      ["Fotos", `${BASE}?tipo=fotos`],
      ["Ilustraciones", `${BASE}?tipo=ilustraciones`],
      ["Videos", `${BASE}?tipo=videos`],
      ["Audios", `${BASE}?tipo=audios`],
    ]);
    expect(links.filter((a) => a.hasAttribute("aria-current")).map((a) => a.textContent)).toEqual(["Frases"]);
    expect(screen.getByRole("link", { name: "Frases" })).toHaveAttribute("aria-current", "page");
  });
});

describe("AlbumHeader", () => {
  it("in an album, goes back to the recipe, pastes a memory and counts them", () => {
    render(
      <AlbumHeader
        title="El álbum de Caldo"
        subtitle="Sub"
        intro="Intro"
        recipe={{ slug: "caldo", summary: "7 recuerdos de 5 personas" }}
      />,
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("El álbum de Caldo");
    expect(screen.getByRole("link", { name: es["album.back"] })).toHaveAttribute("href", "/recetas/caldo");
    expect(screen.getByRole("link", { name: es["album.paste"] })).toHaveAttribute(
      "href",
      "/plataforma/recetas/caldo/memorias/new",
    );
    expect(screen.getByText("7 recuerdos de 5 personas")).toBeInTheDocument();
  });

  it("in /memorias, has neither", () => {
    render(<AlbumHeader title="Memorias" subtitle="Sub" intro="Intro" />);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getByText("Intro")).toBeInTheDocument();
  });
});
