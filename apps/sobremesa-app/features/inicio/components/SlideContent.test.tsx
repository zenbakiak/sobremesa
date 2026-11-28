import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SlideContent } from "./SlideContent";

describe("SlideContent", () => {
  it("writes ### and ###### as eyebrows in capitals, never as headings", () => {
    const { container } = render(<SlideContent>{"### Bienvenido a\n\n###### Desde 2025"}</SlideContent>);
    const eyebrows = [...container.querySelectorAll("p.uppercase")];
    expect(eyebrows.map((p) => p.textContent)).toEqual(["Bienvenido a", "Desde 2025"]);
    expect(eyebrows[0]).toHaveClass("tracking-widest");
    expect(screen.queryByRole("heading")).toBeNull();
  });

  it("writes # in the logo's script at its hero size", () => {
    render(<SlideContent>{"# Sobremesa"}</SlideContent>);
    const title = screen.getByText("Sobremesa");
    expect(title.tagName).toBe("P");
    expect(title).toHaveClass("font-logo", "md:text-logo-hero");
  });

  it("centers an image with its alt", () => {
    render(<SlideContent>{"![Sobremesa](/sobremesa-logo-blanco.png)"}</SlideContent>);
    const img = screen.getByRole("img", { name: "Sobremesa" });
    expect(img).toHaveAttribute("src", "/sobremesa-logo-blanco.png");
    expect(img).toHaveClass("mx-auto");
  });

  it("writes a quote large and spaced, and a dash paragraph after it as the signature between rules", () => {
    const { container } = render(
      <SlideContent>{"> “La pérdida de un platillo”\n\n— Jeffrey Pilcher"}</SlideContent>,
    );
    const quote = container.querySelector("blockquote");
    expect(quote).toHaveTextContent("“La pérdida de un platillo”");
    expect(quote).toHaveClass("font-titulo", "tracking-cita");
    const signature = container.querySelector("[data-firma]");
    expect(signature).toHaveTextContent(/^Jeffrey Pilcher$/);
    expect(signature?.querySelectorAll("span[aria-hidden]")).toHaveLength(2);
  });

  it("takes `- Name` after a quote (a list in Markdown) as the signature too", () => {
    const { container } = render(<SlideContent>{"> Cada época\n\n- Emilia Pardo"}</SlideContent>);
    expect(container.querySelector("[data-firma]")).toHaveTextContent(/^Emilia Pardo$/);
    expect(container.querySelector("ul")).toBeNull();
  });

  it("leaves a dash paragraph alone when no quote comes before it", () => {
    const { container } = render(<SlideContent>{"Texto\n\n— no es firma\n\n- una\n- lista"}</SlideContent>);
    expect(container.querySelector("[data-firma]")).toBeNull();
    expect(container).toHaveTextContent("— no es firma");
    expect(container.querySelectorAll("li")).toHaveLength(2);
  });

  it("drops raw HTML and shows an unsafe link as plain text", () => {
    const { container } = render(
      <SlideContent>{"Hola <script>alert(1)</script> [clic](javascript:alert(2))"}</SlideContent>,
    );
    expect(container.querySelector("script, a")).toBeNull();
    expect(container.textContent).not.toMatch(/alert/);
    expect(container).toHaveTextContent("clic");
  });
});
