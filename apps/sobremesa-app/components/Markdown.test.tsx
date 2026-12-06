import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { Markdown } from "./Markdown";

describe("Markdown", () => {
  it("lets a long run without spaces (a URL as text) break instead of widening the page", () => {
    const { container } = render(<Markdown>{`Ver https://ejemplo.mx/${"a".repeat(150)}`}</Markdown>);
    expect(container.firstElementChild).toHaveClass("wrap-anywhere");
  });

  it("renders numbered steps as an ordered list", () => {
    render(<Markdown>{"1. Hervir la leche.\n2. Agregar **nuez**."}</Markdown>);
    const items = screen.getAllByRole("listitem");
    expect(items.map((li) => li.textContent)).toEqual(["Hervir la leche.", "Agregar nuez."]);
    expect(items[0].closest("ol")).not.toBeNull();
  });

  it("drops raw HTML tags together with what they enclose", () => {
    const { container } = render(
      <Markdown>
        {"Hola <script>alert(1)</script> <b>negrita</b> mundo\n\n<style>p{}</style>\n\n<div>\nbloque\n</div>"}
      </Markdown>,
    );
    // The only div is the component's own wrapper.
    expect(container.firstElementChild?.querySelector("script, b, style, div")).toBeNull();
    expect(container.textContent).not.toMatch(/alert|negrita|p\{\}|bloque/);
    expect(container.textContent).toContain("Hola");
    expect(container.textContent).toContain("mundo");
  });

  it("keeps the paragraphs after an unclosed block tag", () => {
    const { container } = render(
      <Markdown>
        {
          "Parrafo siguiente al no cerrado FIN4.\n\n<div>\n\nDentro de div FIN5.\n\nParrafo legitimo final FIN6."
        }
      </Markdown>,
    );
    expect(container.firstElementChild?.querySelector("div")).toBeNull();
    for (const text of ["FIN4", "FIN5", "FIN6"]) expect(container.textContent).toContain(text);
  });

  it("keeps the text after a void or self-closing tag", () => {
    const { container } = render(
      <Markdown>{'Antes <img src=x onerror="alert(1)"> después<br/> fin'}</Markdown>,
    );
    expect(container.querySelector("img, br")).toBeNull();
    expect(container.textContent).toMatch(/Antes\s+después\s+fin/);
  });

  it("shows a link with an unsafe URL as plain text", () => {
    render(<Markdown>{"[clic](javascript:alert(1)) y [receta](https://sobremesa.mx/recetas/x)"}</Markdown>);
    expect(screen.getByText(/clic/)).toBeInTheDocument();
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "receta" })).toHaveAttribute(
      "href",
      "https://sobremesa.mx/recetas/x",
    );
  });

  it("with `gfm`, renders a table that scrolls sideways inside its own box, still without raw HTML", () => {
    const { container } = render(
      <Markdown gfm>
        {
          "| Dato | Uso |\n|---|---|\n| Correo | Entrar <b>oculto1</b> |\n| Nombre | ~~Firmar~~ 2~3 tazas o 4~5 piezas |\n\n<script>alert(1)</script>"
        }
      </Markdown>,
    );
    const table = screen.getByRole("table");
    expect(table.parentElement).toHaveClass("overflow-x-auto");
    expect(table.parentElement?.parentElement).toBe(container.firstElementChild);
    expect(screen.getAllByRole("columnheader").map((th) => th.textContent)).toEqual(["Dato", "Uso"]);
    expect(screen.getAllByRole("cell").map((td) => td.textContent?.trim())).toEqual([
      "Correo",
      "Entrar",
      "Nombre",
      "Firmar 2~3 tazas o 4~5 piezas",
    ]);
    expect(container.querySelector("del")).toHaveTextContent(/^Firmar$/);
    expect(container.querySelector("script, b")).toBeNull();
    expect(container.textContent).not.toMatch(/oculto|alert|\|/);
  });

  it("without `gfm`, leaves a table as written (recipes: the voice reads the same text)", () => {
    const { container } = render(<Markdown>{"| Dato | Uso |\n|---|---|\n| Correo | Entrar |"}</Markdown>);
    expect(container.querySelector("table")).toBeNull();
    expect(container.textContent).toContain("| Correo | Entrar |");
  });

  it("groups each #### with its text up to the next title of level 4 or higher, only when asked", () => {
    const md =
      "Intro.\n\n#### Marinar\n\nUnta **la carne** con [sal](https://x.mx).\n\n##### Tip\n\n- Deja\n- reposar\n\n### Otra\n\nFuera.\n\n#### Cocinar\n\nAsa.";
    const h4Sections = {
      className: "seccion",
      title: (h4: ReactNode, s: { n: number; title: string }) => (
        <div data-title={s.title} data-n={s.n}>
          {h4}
        </div>
      ),
    };
    const { container, rerender } = render(<Markdown h4Sections={h4Sections}>{md}</Markdown>);
    const sections = [...container.querySelectorAll("section.seccion")];
    expect(sections).toHaveLength(2);
    const rows = sections.map((s) => s.firstElementChild as HTMLElement);
    expect(rows.map((r) => [r.dataset.n, r.dataset.title])).toEqual([
      ["1", "Marinar"],
      ["2", "Cocinar"],
    ]);
    expect(sections[0]).toHaveTextContent("Tip");
    expect(sections[0]).not.toHaveTextContent("Fuera.");
    expect(container.querySelector("h4")).not.toHaveAttribute("data-section");

    rerender(<Markdown>{md}</Markdown>);
    expect(container.querySelector("section")).toBeNull();
    expect(container.querySelector("[data-title]")).toBeNull();
  });

  it("leaves raw HTML out of a #### section and its title", () => {
    const h4Sections = {
      className: "",
      title: (h4: ReactNode, s: { n: number; title: string }) => <div data-title={s.title}>{h4}</div>,
    };
    const { container } = render(
      <Markdown h4Sections={h4Sections}>
        {
          '#### Salsa <b>oculto1</b>\n<script>alert(2)</script>\n\nMuele <img src=x onerror="alert(3)"> el chile <span>oculto4</span> fin.\n\n<div>\noculto5\n</div>'
        }
      </Markdown>,
    );
    expect((container.querySelector("[data-title]") as HTMLElement).dataset.title).toBe("Salsa");
    expect(container.querySelector("section")).toHaveTextContent(/^Salsa\s+Muele\s+el chile\s+fin\.$/);
    expect(container.textContent).not.toMatch(/oculto|alert/);
    expect(container.querySelector("script, img, span, b")).toBeNull();
  });
});
