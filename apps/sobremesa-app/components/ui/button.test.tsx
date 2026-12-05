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

  it.each([
    ["xs", ["h-6", "text-xs"]],
    ["sm", ["h-9", "text-sm"]],
    ["default", ["h-11", "text-base"]],
    ["lg", ["h-12", "text-lg"]],
    ["icon", ["size-11"]],
    ["icon-xs", ["size-6"]],
    ["icon-sm", ["size-9"]],
    ["icon-lg", ["size-12"]],
  ] as const)("keeps the pill at size %s with its height and text", (size, classes) => {
    render(<Button size={size}>Buscar</Button>);
    expect(screen.getByRole("button", { name: "Buscar" })).toHaveClass("rounded-full", ...classes);
  });

  it.each([
    ["default", ["bg-primary", "text-primary-foreground", "hover:bg-primary/90"]],
    ["secondary", ["bg-secondary", "text-secondary-foreground", "hover:bg-secondary/80"]],
    ["outline", ["border-input", "bg-background", "hover:bg-accent", "hover:text-accent-foreground"]],
    ["acento", ["bg-receta-acento", "text-tinta", "hover:bg-receta-acento/80"]],
    ["ghost", ["hover:bg-accent", "hover:text-accent-foreground"]],
    ["link", ["text-primary", "hover:underline"]],
    ["destructive", ["bg-destructive", "text-primary-foreground", "hover:bg-destructive/90"]],
  ] as const)("paints the %s variant with its background, text and hover", (variant, classes) => {
    render(<Button variant={variant}>Guardar</Button>);
    expect(screen.getByRole("button", { name: "Guardar" })).toHaveClass(...classes);
  });

  it("shows the not-allowed cursor when disabled instead of dropping pointer events", () => {
    render(<Button disabled>Guardar</Button>);
    const button = screen.getByRole("button", { name: "Guardar" });
    expect(button).toBeDisabled();
    expect(button).toHaveClass("disabled:cursor-not-allowed", "disabled:opacity-50");
    expect(button).not.toHaveClass("disabled:pointer-events-none");
  });

  it("dims and blocks the cursor while aria-busy, like disabled", () => {
    render(<Button aria-busy>Guardar</Button>);
    expect(screen.getByRole("button", { name: "Guardar" })).toHaveClass(
      "aria-busy:cursor-not-allowed",
      "aria-busy:opacity-50",
    );
  });
});
