// Reading the albums: GET /api/sobremesa/memories (docs/api.md). The server components render the first page (SEO)
// with these; the browser loads the next ones with album-queries.ts.

import { cacheLife, cacheTag } from "next/cache";
import { cache } from "react";
import { ClientResponseError } from "pocketbase";
import type { MemoriesPage, MemoryItem, Recipe } from "@sobremesa/shared";
import { publicLife, publicRead, tags } from "@/lib/cache";
import { serverPb } from "@/lib/pb";
import type { MemoriesParams } from "./album";
import { fetchMemories } from "./album-queries";

/** The recipe an album belongs to: its title for the heading, its cover for shared links. */
export type AlbumRecipe = Pick<Recipe, "id" | "collectionId" | "slug" | "title" | "cover">;

const isNotFound = (err: unknown) => err instanceof ClientResponseError && err.status === 404;

/** A published recipe by slug, or null (the album answers 404). Memoized per request, for metadata and page.
 *  Another error is logged and also yields null; with the edge on it is thrown instead (lib/cache.ts publicRead). */
export const getAlbumRecipe = cache((slug: string) =>
  publicRead(() => cachedAlbumRecipe(slug), null, "album: could not load the recipe", slug),
);

/** The first page of an album (or of every album without `recipe`), rendered on the server. A failure shows an
 *  empty board rather than an error page; null only when the server says the album doesn't exist. With the edge on it is thrown instead (lib/cache.ts publicRead). */
export const getFirstPage = cache((recipe: string | undefined, kind: MemoriesParams["kind"]) =>
  publicRead(
    () => cachedMemories({ recipe, kind }),
    { items: [], next: null } satisfies MemoriesPage,
    "album: could not list memories",
    recipe,
    kind,
  ),
);

/** One published memory by its slug, or null (also when PocketBase fails). With the edge on it is thrown instead (lib/cache.ts publicRead). */
export const getMemory = cache((slug: string) =>
  publicRead(
    async (): Promise<MemoryItem | null> => (await cachedMemories({ slug }))?.items[0] ?? null,
    null,
    "album: could not load the memory",
    slug,
  ),
);

// Kept in the cache (PRD-22). They throw on an error, which Next never keeps; null (404) is kept: publishing
// invalidates `recipes` or `notes`.

async function cachedAlbumRecipe(slug: string): Promise<AlbumRecipe | null> {
  "use cache";
  cacheLife(publicLife);
  cacheTag(tags.recipes);
  const client = serverPb();
  try {
    const recipe = await client
      .collection("recipes")
      .getFirstListItem<AlbumRecipe>(client.filter('slug = {:slug} && status = "published"', { slug }), {
        fields: "id,collectionId,slug,title,cover",
      });
    cacheTag(tags.recipe(recipe.id));
    return recipe;
  } catch (err) {
    if (isNotFound(err)) return null;
    throw err;
  }
}

/** A page of GET /api/sobremesa/memories as it was read here before: anonymous, without the visitor's id. */
async function cachedMemories(params: MemoriesParams) {
  "use cache";
  cacheLife(publicLife);
  cacheTag(tags.notes, tags.media, tags.recipes);
  return fetchMemories(serverPb(), params);
}
