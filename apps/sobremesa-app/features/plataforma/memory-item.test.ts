import { describe, expect, it } from "vitest";
import type { Media } from "@sobremesa/shared";
import { type NoteRecord, toMemoryItem } from "./memory-item";

const note = (over: Partial<NoteRecord> = {}) =>
  ({
    id: "n1",
    collectionId: "c_notes",
    collectionName: "notes",
    slug: "",
    kind: "photo_set",
    title: "La mesa",
    body: "Los domingos.",
    attribution: "",
    signature: "",
    published_at: "",
    updated: "2026-11-14 10:00:00.000Z",
    embeds: null,
    recipe: "r1",
    author: "u1",
    status: "in_review",
    expand: {
      author: { name: "Ana Garza" },
      recipe: { id: "r1", slug: "caldo", title: "Caldo de verduras" },
    },
    ...over,
  }) as NoteRecord;

const media = (id: string, file: string, sort: number): Media =>
  ({
    id,
    collectionId: "c_media",
    collectionName: "media",
    note: "n1",
    file,
    title: `Pie ${id}`,
    alt: `Descripción ${id}`,
    description: "",
    sort,
  }) as Media;

describe("toMemoryItem", () => {
  it("takes the note's recipe, its media with alt and URL, and the sending date", () => {
    const item = toMemoryItem(note(), [media("m1", "a b.jpg", 0), media("m2", "c.png", 1)]);
    expect(item).toMatchObject({
      id: "n1",
      kind: "photo_set",
      author: "u1",
      published_at: "2026-11-14 10:00:00.000Z",
      embeds: [],
      recipe: { id: "r1", slug: "caldo", title: "Caldo de verduras" },
      stats: { likes: 0, views: 0 },
      liked: false,
      saved: false,
    });
    expect(item.media).toEqual([
      {
        id: "m1",
        file: "a b.jpg",
        url: "/api/files/c_media/m1/a%20b.jpg",
        title: "Pie m1",
        alt: "Descripción m1",
        description: "",
        sort: 0,
      },
      expect.objectContaining({ id: "m2", url: "/api/files/c_media/m2/c.png", sort: 1 }),
    ]);
  });

  it("signs with the signature, or else the author's name", () => {
    expect(toMemoryItem(note(), []).signature).toBe("Ana Garza");
    expect(toMemoryItem(note({ signature: "Tu nieta" }), []).signature).toBe("Tu nieta");
  });

  it("keeps the publication date and the attribution once there", () => {
    const item = toMemoryItem(
      note({ kind: "quote", attribution: "Mi tía", published_at: "2026-11-15 09:00:00.000Z" }),
      [],
    );
    expect(item).toMatchObject({ attribution: "Mi tía", published_at: "2026-11-15 09:00:00.000Z" });
  });

  it("takes what a list knows of its ♥ and Guardar", () => {
    const seed = { stats: { likes: 4, views: 9 }, liked: true, saved: undefined };
    expect(toMemoryItem(note(), [], seed)).toMatchObject(seed);
  });

  it("leaves the recipe empty when it can't be read (an older note, or no longer published)", () => {
    expect(toMemoryItem(note({ recipe: "", expand: {} }), []).recipe).toEqual({
      id: "",
      slug: "",
      title: "",
    });
  });
});
