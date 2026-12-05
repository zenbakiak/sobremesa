import { cacheLife, cacheTag } from "next/cache";
import type { MemoryCardData } from "@/components/MemoryCard";
import { authorTags, publicLife, publicRead, tags } from "@/lib/cache";
import { serverPb } from "@/lib/pb";

export type { MemoryCardData };

export const LATEST_MEMORIES_LIMIT = 7;

/** List options for the newest published notes. Every kind (memory, story, poem) counts as a "memoria" on the site,
 *  as in the "Memorias" section of the header. */
export function latestMemoriesQuery() {
  return {
    page: 1,
    perPage: LATEST_MEMORIES_LIMIT,
    options: { filter: 'status = "published"', sort: "-published_at", expand: "author,terms,terms.taxonomy" },
  };
}

/** Newest published notes for server components; an empty list if PocketBase fails. With the edge on it is thrown instead (lib/cache.ts publicRead). */
export const getLatestMemories = (): Promise<MemoryCardData[]> =>
  publicRead(cachedLatestMemories, [], "home: could not list the latest memories");

/** Whether a recipe has a published memory, for the link to its album on the recipe page (PRD-18). False if
 *  PocketBase fails: the link is left out. With the edge on it is thrown instead (lib/cache.ts publicRead). */
export const hasRecipeMemories = (recipeId: string): Promise<boolean> =>
  publicRead(
    () => cachedHasMemories(recipeId),
    false,
    "recipe page: could not look for the memories of",
    recipeId,
  );

async function cachedLatestMemories() {
  "use cache";
  cacheLife(publicLife);
  const { page, perPage, options } = latestMemoriesQuery();
  const { items } = await serverPb().collection("notes").getList<MemoryCardData>(page, perPage, options);
  cacheTag(tags.notes, tags.taxonomy, ...authorTags(items));
  return items;
}

async function cachedHasMemories(recipeId: string) {
  "use cache";
  cacheLife(publicLife);
  cacheTag(tags.notes);
  const pb = serverPb();
  const res = await pb.collection("notes").getList(1, 1, {
    filter: pb.filter('status = "published" && recipe = {:id}', { id: recipeId }),
    fields: "id",
    skipTotal: true,
  });
  return res.items.length > 0;
}
