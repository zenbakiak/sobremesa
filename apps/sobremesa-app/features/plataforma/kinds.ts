// What sets apart the two kinds of content an author writes (PRD-07 §2 and §6): recipes and memories (`notes`).
// The lists, their row actions and the editors' saving are the same for both; only these values change. Plain data,
// so server pages can hand a kind to client components.

/** `messages` is the prefix of the keys of messages/es.json that differ between the two (add, empty, …); `site` is
 *  where the published ones are read. */
export type ContentKind = {
  collection: "recipes" | "notes";
  base: string;
  site: string;
  messages: "myRecipes" | "myMemories";
};

export const RECIPES: ContentKind = {
  collection: "recipes",
  base: "/plataforma/recetas",
  site: "/recetas",
  messages: "myRecipes",
};

export const MEMORIES: ContentKind = {
  collection: "notes",
  base: "/plataforma/memorias",
  site: "/memorias",
  messages: "myMemories",
};

export const editHref = (kind: ContentKind, id: string) => `${kind.base}/${id}/editar`;
export const siteHref = (kind: ContentKind, slug: string) => `${kind.site}/${slug}`;
