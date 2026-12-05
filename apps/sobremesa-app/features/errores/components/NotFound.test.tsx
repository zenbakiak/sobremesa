import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import es from "@/messages/es.json";
import { NotFound } from "./NotFound";

vi.mock("@/public/faq-mesa.webp", () => ({ default: { src: "/faq-mesa.webp", width: 608, height: 736 } }));

describe("NotFound", () => {
  it("shows one title and links back home and to the recipes", () => {
    render(<NotFound />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(es["notFound.title"]);
    expect(screen.getByRole("link", { name: es["notFound.home"] })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: es["notFound.recipes"] })).toHaveAttribute("href", "/recetas");
  });
});
