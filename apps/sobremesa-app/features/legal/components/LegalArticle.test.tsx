import { render, screen } from "@testing-library/react";
import type { LegalPage } from "@sobremesa/shared";
import { describe, expect, it } from "vitest";
import { LegalArticle } from "./LegalArticle";

const page = {
  id: "l1",
  slug: "terminos-y-condiciones",
  title: "Términos y condiciones",
  body: "## Uso del sitio\n\n- Comparte con **respeto**.\n- Lee el [aviso](/aviso-de-privacidad).",
  updated: "2026-11-28 18:00:00.000Z",
} as LegalPage;

describe("LegalArticle", () => {
  it("shows the title, the date of the last change and the Markdown with its format", () => {
    render(<LegalArticle page={page} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Términos y condiciones");
    expect(screen.getByText("28 de noviembre de 2026")).toHaveAttribute(
      "datetime",
      "2026-11-28T18:00:00.000Z",
    );
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("Uso del sitio");
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText("respeto").tagName).toBe("STRONG");
    expect(screen.getByRole("link", { name: "aviso" })).toHaveAttribute("href", "/aviso-de-privacidad");
  });

  it("renders a Markdown table as a table", () => {
    render(<LegalArticle page={{ ...page, body: "| Dato | Uso |\n|---|---|\n| Correo | Entrar |" }} />);
    expect(screen.getAllByRole("columnheader").map((th) => th.textContent)).toEqual(["Dato", "Uso"]);
    expect(screen.getAllByRole("cell").map((td) => td.textContent)).toEqual(["Correo", "Entrar"]);
  });

  it("leaves the date out when it can't be read", () => {
    render(<LegalArticle page={{ ...page, updated: "" }} />);
    expect(screen.queryByText(/Última actualización/)).not.toBeInTheDocument();
  });
});
