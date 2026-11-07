import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Term } from "@sobremesa/shared";
import es from "@/messages/es.json";
import type { MemoryCardData } from "../queries";
import { MemoryCard } from "./MemoryCard";

const memory = (over: Partial<MemoryCardData> = {}) =>
  ({
    id: "n1",
    collectionId: "sm_notes",
    slug: "la-receta-de-la-tia-daniela",
    title: "La receta de la tía Daniela",
    cover: "tia.jpg",
    expand: { author: { name: "Mariana Ortega" }, terms: [{ id: "t1", name: { es: "Monterrey" } } as Term] },
    ...over,
  }) as MemoryCardData;

describe("MemoryCard", () => {
  it("links to the memory and shows title, author, terms and the described photo", () => {
    render(<MemoryCard memory={memory()} />);
    expect(screen.getByRole("link")).toHaveAttribute("href", "/memorias/la-receta-de-la-tia-daniela");
    expect(screen.getByRole("heading", { name: "La receta de la tía Daniela" })).toBeInTheDocument();
    expect(screen.getByText("Mariana Ortega")).toBeInTheDocument();
    expect(screen.getByRole("listitem")).toHaveTextContent("Monterrey");
    expect(
      screen.getByRole("img", {
        name: es["card.photoAlt"].replace("{title}", "La receta de la tía Daniela"),
      }),
    ).toBeInTheDocument();
  });

  it("shows a labelled placeholder without a cover", () => {
    render(<MemoryCard memory={memory({ cover: "" })} />);
    expect(screen.getByRole("img", { name: es["card.noPhoto"] })).toBeInTheDocument();
  });
});
