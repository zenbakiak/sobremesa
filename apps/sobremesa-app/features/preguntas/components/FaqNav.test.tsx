import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { groupFaqs } from "@/lib/faqs";
import es from "@/messages/es.json";
import { FaqNav } from "./FaqNav";
import { FaqSections } from "./FaqSections";
import { category, faq } from "./fixtures";

const groups = groupFaqs(
  [category("2", 2), category("1", 1, "Corto"), category("vacia", 0)],
  [faq("b", "2"), faq("a", "1")],
);

describe("FaqNav", () => {
  it("links each category with questions (its short label, else its name), then Contacto", () => {
    render(<FaqNav groups={groups} />);
    const nav = screen.getByRole("navigation", { name: es["faq.nav"] });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((a) => [a.textContent, a.getAttribute("href")]),
    ).toEqual([
      ["Corto", "#cat-1"],
      ["Categoría 2", "#cat-2"],
      [es["faq.contact"], "#contacto"],
    ]);
  });

  it("still offers Contacto when there are no questions", () => {
    render(<FaqNav groups={[]} />);
    expect(screen.getAllByRole("link").map((a) => a.textContent)).toEqual([es["faq.contact"]]);
  });
});

describe("FaqSections", () => {
  it("titles each category with its name, anchored at its slug, in order", () => {
    render(<FaqSections groups={groups} />);
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(es["faq.title"]);
    const titles = screen.getAllByRole("heading", { level: 3 });
    expect(titles.map((h) => h.textContent)).toEqual(["Categoría 1", "Categoría 2"]);
    expect(titles[0].closest("section")).toHaveAttribute("id", "cat-1");
    expect(screen.getByRole("button", { name: "¿Pregunta a?" })).toBeInTheDocument();
  });

  it("says when nothing is published, and when the questions could not be loaded", () => {
    const { rerender } = render(<FaqSections groups={[]} />);
    expect(screen.getByText(es["faq.empty"])).toBeInTheDocument();
    rerender(<FaqSections groups={null} />);
    expect(screen.getByRole("alert")).toHaveTextContent(es["faq.loadError"]);
  });
});
