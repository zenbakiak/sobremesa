// Reading the albums: GET /api/sobremesa/memories (docs/api.md). The server components render the first page (SEO)
// with these; the browser loads the next ones with album-queries.ts.

import { cache } from "react";
import type PocketBase from "pocketbase";
import { ClientResponseError } from "pocketbase";
import type { MemoriesPage, MemoryItem, Recipe } from "@sobremesa/shared";
import { serverPb } from "@/lib/pb";
import { memoriesPath, type MemoriesParams } from "./album";

/** The recipe an album belongs to: its title for the heading, its cover for shared links. */
export type AlbumRecipe = Pick<Recipe, "id" | "collectionId" | "slug" | "title" | "cover">;

const isNotFound = (err: unknown) => err instanceof ClientResponseError && err.status === 404;

/** A page of memories; null when the server says 404 (the recipe or the memory is not published). */
export async function fetchMemories(
  client: PocketBase,
  params: MemoriesParams,
  headers?: Record<string, string>,
): Promise<MemoriesPage | null> {
  try {
    return await client.send<MemoriesPage>(memoriesPath(params), { headers, requestKey: null });
  } catch (err) {
    if (isNotFound(err)) return null;
    throw err;
  }
}

/** A published recipe by slug, or null (the album answers 404). Memoized per request, for metadata and page. */
export const getAlbumRecipe = cache(async (slug: string): Promise<AlbumRecipe | null> => {
  const client = serverPb();
  try {
    return await client
      .collection("recipes")
      .getFirstListItem<AlbumRecipe>(client.filter('slug = {:slug} && status = "published"', { slug }), {
        fields: "id,collectionId,slug,title,cover",
      });
  } catch (err) {
    if (!isNotFound(err)) console.error("album: could not load the recipe", slug, err);
    return null;
  }
});

/** The first page of an album (or of every album without `recipe`), rendered on the server. A failure shows an
 *  empty board rather than an error page; null only when the server says the album doesn't exist. */
export const getFirstPage = cache(async (recipe: string | undefined, kind: MemoriesParams["kind"]) => {
  try {
    return await fetchMemories(serverPb(), { recipe, kind });
  } catch (err) {
    console.error("album: could not list memories", recipe, kind, err);
    return { items: [], next: null } satisfies MemoriesPage;
  }
});

/** One published memory by its slug, or null. */
export const getMemory = cache(async (slug: string): Promise<MemoryItem | null> => {
  try {
    return (await fetchMemories(serverPb(), { slug }))?.items[0] ?? null;
  } catch (err) {
    console.error("album: could not load the memory", slug, err);
    return null;
  }
});
