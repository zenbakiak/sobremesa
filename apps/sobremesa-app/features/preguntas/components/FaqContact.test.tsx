import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FaqContact } from "./FaqContact";

vi.mock("@/public/faq-mesa.webp", () => ({ default: { src: "/faq-mesa.webp", width: 608, height: 736 } }));

afterEach(() => vi.unstubAllEnvs());

function emailLink() {
  return screen.getByRole("link", { name: /@sobremesa\.eat|@ejemplo\.org/ });
}

describe("FaqContact", () => {
  it("shows the address of MAIL_CONTACT (NEXT_PUBLIC_CONTACT_EMAIL) and writes to it", () => {
    vi.stubEnv("NEXT_PUBLIC_CONTACT_EMAIL", "prueba@ejemplo.org");
    render(<FaqContact />);
    expect(emailLink()).toHaveTextContent("prueba@ejemplo.org");
    expect(emailLink()).toHaveAttribute("href", "mailto:prueba@ejemplo.org");
  });

  it("falls back to the server's default when it is unset or empty", () => {
    vi.stubEnv("NEXT_PUBLIC_CONTACT_EMAIL", "");
    render(<FaqContact />);
    expect(emailLink()).toHaveTextContent("hola@sobremesa.eat");
    expect(emailLink()).toHaveAttribute("href", "mailto:hola@sobremesa.eat");
  });
});
