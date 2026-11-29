// A note read with the SDK in the shape of a GET /api/sobremesa/memories item (MemoryItem), so the moderation preview
// and /plataforma/guardados show it with the album's own card: /memories only returns published notes, and one at a
// time by slug. Tested in memory-item.test.ts.

import type { Media, MemoryItem, Note, Recipe, User } from "@sobremesa/shared";

/** A note with its author and recipe expanded (missing when they can't be read). */
export type NoteRecord = Omit<Note, "expand"> & {
  expand?: { author?: Pick<User, "name">; recipe?: Pick<Recipe, "slug" | "title"> };
};

/** What a list knows of the card's ♥ and Guardar; without it, no counts and neither given (a note in review). */
type Seed = Pick<MemoryItem, "stats" | "liked" | "saved">;

/** The card's item: the signature falls back to the author's name, as the server does; the date is the last change
 *  (the sending) until it is published. Media keep the given order. */
export function toMemoryItem(
  note: NoteRecord,
  media: Media[],
  seed: Seed = { stats: { likes: 0, views: 0 }, liked: false, saved: false },
): MemoryItem {
  const recipe = note.expand?.recipe;
  return {
    id: note.id,
    slug: note.slug,
    kind: note.kind,
    title: note.title,
    body: note.body,
    attribution: note.attribution ?? "",
    signature: note.signature || note.expand?.author?.name || "",
    author: note.author,
    published_at: note.published_at || note.updated,
    embeds: note.embeds ?? [],
    recipe: { id: note.recipe, slug: recipe?.slug ?? "", title: recipe?.title ?? "" },
    media: media.map((m) => ({
      id: m.id,
      file: m.file,
      url: `/api/files/${m.collectionId}/${m.id}/${encodeURIComponent(m.file)}`,
      title: m.title,
      alt: m.alt ?? "",
      description: m.description,
      sort: m.sort,
    })),
    ...seed,
  };
}
