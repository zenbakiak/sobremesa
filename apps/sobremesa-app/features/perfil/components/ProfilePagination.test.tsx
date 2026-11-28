import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import es from "@/messages/es.json";
import { ProfilePagination } from "./ProfilePagination";

describe("ProfilePagination", () => {
  it("links the pages around the current one, page 1 without the parameter", () => {
    render(<ProfilePagination id="u1" section="memories" page={2} totalPages={3} />);
    const nav = screen.getByRole("navigation", { name: es["perfil.pagination"] });
    expect(nav).toHaveTextContent("Página 2 de 3");
    expect(screen.getByRole("link", { name: es["recipes.previous"] })).toHaveAttribute(
      "href",
      "/perfil/u1/memorias",
    );
    expect(screen.getByRole("link", { name: es["recipes.next"] })).toHaveAttribute(
      "href",
      "/perfil/u1/memorias?page=3",
    );
  });

  it("is nothing when everything fits on one page", () => {
    const { container } = render(<ProfilePagination id="u1" section="recipes" page={1} totalPages={1} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("says when the page is past the last one and links to the last", () => {
    render(<ProfilePagination id="u1" section="favorites" page={9} totalPages={2} />);
    expect(screen.getByRole("status")).toHaveTextContent("No hay nada en la página 9.");
    expect(screen.getByRole("link", { name: es["perfil.lastPage"] })).toHaveAttribute(
      "href",
      "/perfil/u1/favoritos?page=2",
    );
  });
});
