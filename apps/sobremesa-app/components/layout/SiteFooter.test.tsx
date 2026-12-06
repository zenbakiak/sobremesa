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
      [es["nav.ourRecipes"], "/recetas"],
      [es["nav.blog"], "/blog"],
      [es["footer.privacy"], "/aviso-de-privacidad"],
      [es["footer.terms"], "/terminos-y-condiciones"],
    ]);
    expect(links(es["footer.support"])).toEqual([
      [es["nav.faq"], "/preguntas-frecuentes"],
      [es["nav.contact"], "/preguntas-frecuentes#contacto"],
    ]);
  });

  it("credits the LabNL with a link that opens in a new tab", () => {
    render(<SiteFooter />);
    const credit = screen.getByText(
      (_, el) => el?.tagName === "P" && el.textContent?.startsWith("Un recetario") === true,
    );
    expect(credit).toHaveTextContent(
      `Un recetario de comidas y memorias familiares, parte del LABNL ${es["ui.opensInNewTab"]}`,
    );
    const link = within(credit).getByRole("link", { name: `LABNL ${es["ui.opensInNewTab"]}` });
    expect(link).toHaveAttribute("href", "https://www.labnuevoleon.mx/");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("ends the «Sobre nosotrxs» column with the legal pages, with no separate legal nav", () => {
    render(<SiteFooter />);
    expect(links(es["footer.aboutUs"]).slice(-2)).toEqual([
      ["Aviso de privacidad", "/aviso-de-privacidad"],
      ["Términos y condiciones", "/terminos-y-condiciones"],
    ]);
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });

  it("keeps the illustration out of the accessibility tree", () => {
    render(<SiteFooter />);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });
});
