import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { FaqAccordion } from "./FaqAccordion";
import { faq } from "./fixtures";

const faqs = [
  faq(
    "a",
    "c1",
    'Es **un recetario**.\n\n<script>alert("x")</script><img src=x onerror="alert(1)">\n\n[malo](javascript:alert(1))',
  ),
  faq("b", "c1", "Sin costo."),
];

describe("FaqAccordion", () => {
  it("opens and closes each question, several at once, with aria-expanded", async () => {
    render(<FaqAccordion faqs={faqs} />);
    const a = screen.getByRole("button", { name: "¿Pregunta a?" });
    const b = screen.getByRole("button", { name: "¿Pregunta b?" });
    expect(a).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Sin costo.")).not.toBeInTheDocument();

    await userEvent.click(a);
    await userEvent.click(b);
    expect(a).toHaveAttribute("aria-expanded", "true");
    expect(b).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Sin costo.")).toBeVisible();

    await userEvent.click(a);
    expect(a).toHaveAttribute("aria-expanded", "false");
    expect(b).toHaveAttribute("aria-expanded", "true");
  });

  it("opens with the keyboard", async () => {
    render(<FaqAccordion faqs={faqs} />);
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "¿Pregunta a?" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(screen.getByRole("button", { name: "¿Pregunta a?" })).toHaveAttribute("aria-expanded", "true");
  });

  it("renders the answer's Markdown and never its raw HTML", async () => {
    const { container } = render(<FaqAccordion faqs={faqs} />);
    await userEvent.click(screen.getByRole("button", { name: "¿Pregunta a?" }));
    expect(screen.getByText("un recetario").tagName).toBe("STRONG");
    expect(container.querySelector("script, img")).toBeNull();
    expect(container).not.toHaveTextContent("alert");
    expect(screen.queryByRole("link", { name: "malo" })).not.toBeInTheDocument();
  });
});
