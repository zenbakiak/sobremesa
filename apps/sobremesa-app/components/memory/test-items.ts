// Memories as GET /api/sobremesa/memories returns them, for the tests of the card and the viewer.
import type { MemoryItem, MemoryMedia } from "@sobremesa/shared";

export const photo = (id: string, alt: string, title = ""): MemoryMedia => ({
  id,
  file: `${id}.jpg`,
  url: `/api/files/sm_media/${id}/${id}.jpg`,
  title,
  alt,
  description: "",
  sort: 0,
});

export function memoryItem(over: Partial<MemoryItem> = {}): MemoryItem {
  return {
    id: "nota1xxxxxxxxxx",
    slug: "la-olla-verde",
    kind: "memory",
    title: "Los domingos de caldo",
    body: "Mi abuela Chelo hacía este caldo.",
    attribution: "",
    signature: "Maru Treviño",
    author: "autora1xxxxxxxx",
    published_at: "2026-11-10 18:00:00.000Z",
    embeds: [],
    recipe: { id: "receta1xxxxxxxx", slug: "caldo-de-verduras", title: "Caldo de verduras" },
    media: [],
    stats: { likes: 12, views: 3 },
    liked: false,
    saved: false,
    ...over,
  };
}
