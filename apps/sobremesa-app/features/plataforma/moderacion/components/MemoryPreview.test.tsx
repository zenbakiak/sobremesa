import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Media } from "@sobremesa/shared";
import { stop } from "@/features/voz/useSpeech";
import { mockAudio, mp3 } from "@/lib/test/audio";
import es from "@/messages/es.json";
import type { ReviewNote } from "../queries";
import { MemoryPreview } from "./MemoryPreview";

afterEach(() => {
  stop();
  vi.restoreAllMocks();
});

const base = {
  id: "n1",
  collectionId: "c_notes",
  slug: "",
  title: "",
  body: "",
  attribution: "",
  signature: "",
  published_at: "",
  updated: "2026-11-14 10:00:00.000Z",
  embeds: null,
  recipe: "r1",
  author: "uana",
  status: "in_review",
  expand: { author: { name: "Ana Garza" }, recipe: { slug: "caldo", title: "Caldo de verduras" } },
};
const note = (over: object) => ({ ...base, ...over }) as unknown as ReviewNote;
const image = {
  id: "m1",
  collectionId: "c_media",
  file: "mesa.jpg",
  title: "La mesa",
  alt: "Platos de Talavera",
  description: "",
  sort: 0,
} as Media;

describe("MemoryPreview", () => {
  it("shows a quote on the album's card, with who said it, and no ♥ nor Guardar", () => {
    render(
      <MemoryPreview
        memory={{
          note: note({ kind: "quote", body: "El caldo no se apura.", attribution: "Mi tía Nena" }),
          media: [],
          audio: {},
        }}
      />,
    );
    const card = screen.getByRole("article");
    expect(card).toHaveClass("bg-cobalto");
    expect(within(card).getByText("El caldo no se apura.")).toBeInTheDocument();
    expect(within(card).getByText("Mi tía Nena")).toBeInTheDocument();
    expect(within(card).getByText("Ana Garza")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(es["album.kind.quote"]);
    expect(screen.queryByRole("button", { name: es["stats.like"] })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: es["album.save"] })).not.toBeInTheDocument();
  });

  it("shows the photos with their caption on the card and their alt among the private fields", () => {
    render(
      <MemoryPreview
        memory={{
          note: note({ kind: "photo_set", title: "La mesa", signature: "Tu nieta" }),
          media: [image],
          audio: {},
        }}
      />,
    );
    expect(
      within(screen.getByRole("article")).getByRole("img", { name: "Platos de Talavera" }),
    ).toBeInTheDocument();
    const details = screen.getByRole("region", { name: es["moderation.memoryPrivate"] });
    expect(within(details).getByRole("link", { name: "Ana Garza" })).toHaveAttribute("href", "/perfil/uana");
    expect(details).toHaveTextContent("Tu nieta");
    // The card's signature also leads to whoever uploaded it.
    expect(within(screen.getByRole("article")).getByRole("link", { name: "Tu nieta" })).toHaveAttribute(
      "href",
      "/perfil/uana",
    );
    expect(details).toHaveTextContent("Platos de Talavera");
    expect(within(details).getByRole("link", { name: "Caldo de verduras" })).toHaveAttribute(
      "href",
      "/recetas/caldo",
    );
  });

  it("▶ by the title plays the memory's MP3 once it has one", async () => {
    const audio = mockAudio();
    const title = "El cabrito de mi tío";
    render(
      <MemoryPreview
        memory={{
          note: note({ kind: "memory", title, body: "Cada domingo." }),
          media: [],
          audio: { memory: mp3("m") },
        }}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: `Escuchar ${title}` }));
    expect(audio.played()).toEqual([mp3("m")]);
  });
});
