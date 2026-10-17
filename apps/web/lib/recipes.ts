import { cache } from "react";
import type { Note, Recipe, Term, Taxonomy } from "@sobremesa/shared";
import { fileUrl, serverPb } from "./pb";
import { SITE_URL, truncate, recipeDescription } from "./seo";

export type PublicRecipe = Recipe & { expand?: Recipe["expand"] & { terms?: (Term & { expand?: { taxonomy?: Taxonomy } })[] } };

/** A published recipe by slug, with classifications (and their taxonomy) and author; null if not visible.
 *  Memoized per request: metadata, page and share image share one fetch. */
export const getRecipe = cache(async (slug: string): Promise<PublicRecipe | null> => {
  const pb = serverPb();
  try {
    // The API rules only expose published recipes to anonymous visitors.
    return await pb.collection("recipes").getFirstListItem<PublicRecipe>(pb.filter("slug = {:slug}", { slug }), {
      expand: "terms,terms.taxonomy,author",
    });
  } catch {
    return null;
  }
});

/** Published notes about a recipe (the API rules hide the rest from the anonymous client). */
export const getNotes = cache(async (recipeId: string) => {
  const pb = serverPb();
  return pb.collection("notes").getFullList<Note>({ filter: pb.filter("recipe = {:id}", { id: recipeId }), sort: "sort,-published_at" });
});

export const recipeUrl = (r: Pick<Recipe, "slug">) => `${SITE_URL}/recetas/${r.slug}`;

/** og:image: the cover's 1200×630 crop (small JPEG), or a generated card when there is no photo. */
export function shareImage(r: PublicRecipe) {
  return r.cover ? fileUrl(r, r.cover, "1200x630") : `${recipeUrl(r)}/og`;
}

export { recipeDescription, truncate };
