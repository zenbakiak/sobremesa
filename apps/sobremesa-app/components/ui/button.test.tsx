import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button } from "./button";

describe("Button", () => {
  it("is a 44 px pill with base-size text by default", () => {
    render(<Button>Entrar</Button>);
    const button = screen.getByRole("button", { name: "Entrar" });
    expect(button).toHaveClass("rounded-full", "h-11", "text-base", "cursor-pointer");
    expect(button).not.toHaveClass("rounded-md", "h-9");
  });

  it("keeps the pill on every size", () => {
    render(<Button size="lg">Buscar</Button>);
    expect(screen.getByRole("button", { name: "Buscar" })).toHaveClass("rounded-full", "h-12", "text-lg");
  });

  it("paints the recipe accent with the acento variant", () => {
    render(<Button variant="acento">Agregar recuerdo</Button>);
    expect(screen.getByRole("button", { name: "Agregar recuerdo" })).toHaveClass(
      "bg-receta-acento",
      "text-tinta",
      "hover:bg-receta-acento/80",
    );
  });

  it("shows the not-allowed cursor when disabled instead of dropping pointer events", () => {
    render(<Button disabled>Guardar</Button>);
    const button = screen.getByRole("button", { name: "Guardar" });
    expect(button).toBeDisabled();
    expect(button).toHaveClass("disabled:cursor-not-allowed");
    expect(button).not.toHaveClass("disabled:pointer-events-none");
  });
});
