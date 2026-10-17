import { cache } from "react";
import type { Media, Note, Taxonomy, Term } from "@sobremesa/shared";
import { fileUrl, serverPb } from "./pb";
import { SITE_URL, truncate } from "./seo";

export type PublicNote = Note & { expand?: Note["expand"] & { terms?: (Term & { expand?: { taxonomy?: Taxonomy } })[] } };

/** A published note by slug, with author, recipe and classifications; null if not visible. Memoized per request. */
export const getNote = cache(async (slug: string): Promise<PublicNote | null> => {
  const pb = serverPb();
  try {
    return await pb.collection("notes").getFirstListItem<PublicNote>(pb.filter("slug = {:slug}", { slug }), {
      expand: "author,recipe,terms",
    });
  } catch {
    return null;
  }
});

export const getMedia = cache(async (noteId: string) => {
  const pb = serverPb();
  return pb.collection("media").getFullList<Media>({ filter: pb.filter("note = {:id}", { id: noteId }), sort: "sort,created" });
});

// ponytail: newest 60, no pagination; add ?page when the archive outgrows one screen.
export const latestNotes = cache(async (limit = 60) => {
  const res = await serverPb().collection("notes").getList<Note>(1, limit, { sort: "-published_at" });
  return res.items;
});

export const noteUrl = (n: Pick<Note, "slug">) => `${SITE_URL}/notas/${n.slug}`;

export const noteDescription = (n: Pick<Note, "summary" | "body" | "title">) => truncate(n.summary || n.body || n.title, 160);

/** og:image: the cover's 1200×630 crop, or the site's default card. */
export const noteShareImage = (n: Note) => (n.cover ? fileUrl(n, n.cover, "1200x630") : `${SITE_URL}/og`);
