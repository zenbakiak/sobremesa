import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Term } from "@sobremesa/shared";
import es from "@/messages/es.json";
import { MemoryCard, type MemoryCardData } from "./MemoryCard";

const memory = (over: Partial<MemoryCardData> = {}) =>
  ({
    id: "n1",
    collectionId: "sm_notes",
    slug: "la-receta-de-la-tia-daniela",
    title: "La receta de la tía Daniela",
    cover: "tia.jpg",
    author: "autora1",
    expand: {
      author: { name: "Mariana Ortega" },
      terms: [{ id: "t1", name: { es: "Monterrey" }, active: true } as Term],
    },
    ...over,
  }) as MemoryCardData;

describe("MemoryCard", () => {
  it("links to the memory and shows title, author, terms and the described photo", () => {
    render(<MemoryCard memory={memory()} />);
    expect(screen.getByRole("link", { name: "La receta de la tía Daniela" })).toHaveAttribute(
      "href",
      "/memorias/la-receta-de-la-tia-daniela",
    );
    expect(screen.getByRole("link", { name: "Mariana Ortega" })).toHaveAttribute("href", "/perfil/autora1");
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

  it("shows the memory's words, without markdown, instead of a placeholder when it has no cover", () => {
    render(
      <MemoryCard
        memory={memory({ cover: "", body: "> Las rajas con **crema** se sirven de a poquito." })}
      />,
    );
    expect(screen.getByText("Las rajas con crema se sirven de a poquito.")).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: es["card.noPhoto"] })).not.toBeInTheDocument();
  });

  it("prefers the summary over the body for those words", () => {
    render(<MemoryCard memory={memory({ cover: "", summary: "El resumen", body: "El cuerpo" })} />);
    expect(screen.getByText("El resumen")).toBeInTheDocument();
    expect(screen.queryByText("El cuerpo")).not.toBeInTheDocument();
  });
});
