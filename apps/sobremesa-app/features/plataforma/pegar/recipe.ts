import { cache } from "react";
import { ClientResponseError } from "pocketbase";
import type { Recipe } from "@sobremesa/shared";
import { serverPb } from "@/lib/pb";

/** The recipe whose album gets the memory. */
export type AlbumRecipe = Pick<Recipe, "id" | "slug" | "title">;

/** A published recipe by slug, or null (the page answers 404): the album only takes memories of published recipes.
 *  Memoized per request, for the metadata and the page. */
export const getAlbumRecipe = cache(async (slug: string): Promise<AlbumRecipe | null> => {
  const pb = serverPb();
  try {
    return await pb
      .collection("recipes")
      .getFirstListItem<AlbumRecipe>(pb.filter('slug = {:slug} && status = "published"', { slug }), {
        fields: "id,slug,title",
      });
  } catch (err) {
    if (!(err instanceof ClientResponseError && err.status === 404))
      console.error("pegar: could not load the recipe", slug, err);
    return null;
  }
});
