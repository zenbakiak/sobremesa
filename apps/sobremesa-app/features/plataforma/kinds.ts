// What sets apart the two kinds of content an author writes (PRD-07 §2 and §6): recipes and memories (`notes`).
// The lists, their row actions and the editors' saving are the same for both; only these values change. Plain data,
// so server pages can hand a kind to client components.

import { editMemoryHref } from "./pegar/links";
import type { MyItem } from "./queries";

/** `messages` is the prefix of the keys of messages/es.json that differ between the two (add, empty, …); `site` is
 *  where the published ones are read; `newHref` where a new one is written. Memories have none: they are pasted
 *  from a recipe's album (PRD-11, decision 2). */
export type ContentKind = {
  collection: "recipes" | "notes";
  base: string;
  site: string;
  messages: "myRecipes" | "myMemories";
  newHref: string | null;
};

export const RECIPES: ContentKind = {
  collection: "recipes",
  base: "/plataforma/recetas",
  site: "/recetas",
  messages: "myRecipes",
  newHref: "/plataforma/recetas/new",
};

export const MEMORIES: ContentKind = {
  collection: "notes",
  base: "/plataforma/memorias",
  site: "/memorias",
  messages: "myMemories",
  newHref: null,
};

/** A recipe's stepper; a memory's album form, which needs its recipe's slug: null for older memories without a
 *  recipe (or whose recipe is no longer published), which can't be edited any more. */
export function editHref(kind: ContentKind, item: Pick<MyItem, "id" | "expand">) {
  if (kind.collection === "recipes") return `${kind.base}/${item.id}/editar`;
  const slug = item.expand?.recipe?.slug;
  return slug ? editMemoryHref(slug, item.id) : null;
}
export const siteHref = (kind: ContentKind, slug: string) => `${kind.site}/${slug}`;
