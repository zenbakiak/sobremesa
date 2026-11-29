import { render, screen } from "@testing-library/react";
import type { HeroSlide } from "@sobremesa/shared";
import { describe, expect, it, vi } from "vitest";
import es from "@/messages/es.json";
import { Hero } from "./Hero";

vi.mock("animejs", () => ({ animate: vi.fn() }));
// Vite gives a static image import as its URL; Next gives its size and blur too.
vi.mock("@/public/inicio-hero.webp", () => ({
  default: { src: "/inicio-hero.webp", width: 1440, height: 756, blurDataURL: "data:image/webp;base64,AA" },
}));

const slide = (id: string, content: string): HeroSlide => ({
  id,
  collectionId: "hero",
  collectionName: "hero_slides",
  background_image: `${id}.jpg`,
  content,
  preset: "fade",
  duration: 5000,
  order: 0,
  active: true,
  author: "u1",
  created: "",
  updated: "",
});

describe("Hero", () => {
  it("shows the static hero, its motto as the h1, without slides", () => {
    render(<Hero slides={[]} />);
    expect(screen.getByRole("heading", { level: 1, name: es["home.title"] })).toBeVisible();
    expect(screen.getByText(es["site.name"])).toBeInTheDocument();
    expect(document.querySelector("[data-slide]")).toBeNull();
  });

  it("shows the slides, each photo covering the hero, and keeps the motto as the h1 for screen readers", () => {
    render(<Hero slides={[slide("s1", "### Bienvenido a"), slide("s2", "> Cita")]} />);
    expect(screen.getByRole("heading", { level: 1, name: es["home.title"] })).toHaveClass("sr-only");
    expect(document.querySelector('[data-slide="current"]')).toHaveTextContent("Bienvenido a");
    const photos = [...document.querySelectorAll("img")];
    expect(photos).toHaveLength(2);
    expect(photos[0].getAttribute("src")).toContain(encodeURIComponent("/api/files/hero/s1/s1.jpg"));
    expect(photos[0]).toHaveClass("object-cover");
  });
});
