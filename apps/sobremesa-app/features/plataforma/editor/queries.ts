import { queryOptions } from "@tanstack/react-query";
import type { Media, Recipe } from "@sobremesa/shared";
import { pb } from "@/lib/pb";
import { getTaxonomy } from "@/lib/taxonomy";
import type { ContentKind } from "../kinds";
import type { CatalogItem } from "./ingredients";

/** The recipe being edited, read fresh each time the editor mounts (a cached copy may predate its last saves) and
 *  then once to fill the stepper: later changes never overwrite it (a notice offers to reload), so it is not
 *  refetched on focus. */
export const editorRecipeQuery = (id: string) =>
  queryOptions({
    queryKey: ["recipes", "editor", id],
    queryFn: () => pb().collection("recipes").getOne<Recipe>(id, { requestKey: null }),
    staleTime: Infinity,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
  });

/** Taxonomies and terms for the selects of step 1 and of the memory form. */
export const editorTaxonomyQuery = () =>
  queryOptions({ queryKey: ["taxonomy"], queryFn: () => getTaxonomy(pb()), staleTime: 5 * 60_000 });

/** The ingredient catalog the parser links lines to; only loaded when the ingredients are saved. */
export const ingredientCatalogQuery = () =>
  queryOptions({
    queryKey: ["ingredients", "catalog"],
    queryFn: () =>
      pb()
        .collection("ingredients")
        .getFullList<CatalogItem>({ fields: "id,key,name,aliases", requestKey: null }),
    staleTime: Infinity,
  });

/** A new draft recipe or memory of the signed-in person (the API rules ask for `author` = them). */
export function createDraft<R>(kind: ContentKind, author: string, body: Record<string, unknown>) {
  return pb()
    .collection(kind.collection)
    .create<R>({ ...body, author, status: "draft" }, { requestKey: null });
}

/** Saves some fields of a draft, or moves it to another status. The SDK sends files as multipart. */
export function updateDraft<R>(kind: ContentKind, id: string, body: Record<string, unknown>) {
  return pb().collection(kind.collection).update<R>(id, body, { requestKey: null });
}

/** At most this many extra photos of a recipe's story (PRD-18; the server refuses the fourth). */
export const STORY_PHOTOS_MAX = 3;

/** The extra photos of a recipe's story (`media` of the recipe), in their order. */
export const storyPhotosQuery = (recipeId: string) =>
  queryOptions({
    queryKey: ["media", "recipe", recipeId],
    queryFn: () =>
      pb()
        .collection("media")
        .getFullList<Media>({
          filter: pb().filter("recipe = {:id}", { id: recipeId }),
          sort: "sort,created",
          requestKey: null,
        }),
  });

/** Stores a photo of the story of a draft recipe; the API rules ask that it is the caller's draft. */
export function addStoryPhoto(recipe: string, file: File, sort: number) {
  return pb().collection("media").create<Media>({ recipe, file, sort }, { requestKey: null });
}

/** Changes the order or the description of a photo of the story. */
export function updateStoryPhoto(id: string, body: Partial<Pick<Media, "sort" | "description">>) {
  return pb().collection("media").update<Media>(id, body, { requestKey: null });
}

export function removeStoryPhoto(id: string) {
  return pb().collection("media").delete(id, { requestKey: null });
}
