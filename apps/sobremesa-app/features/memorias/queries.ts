import type PocketBase from "pocketbase";
import type { MemoryCardData } from "@/components/MemoryCard";
import { serverPb } from "@/lib/pb";

export type { MemoryCardData };

export const LATEST_MEMORIES_LIMIT = 7;

/** List options for the newest published notes. Every kind (memory, story, poem) counts as a "memoria" on the site,
 *  as in the "Memorias" section of the header. */
export function latestMemoriesQuery() {
  return {
    page: 1,
    perPage: LATEST_MEMORIES_LIMIT,
    options: { filter: 'status = "published"', sort: "-published_at", expand: "author,terms" },
  };
}

/** Newest published notes for server components; an empty list if PocketBase fails. */
export async function getLatestMemories(pb: PocketBase = serverPb()): Promise<MemoryCardData[]> {
  const { page, perPage, options } = latestMemoriesQuery();
  try {
    const res = await pb.collection("notes").getList<MemoryCardData>(page, perPage, options);
    return res.items;
  } catch (err) {
    console.error("home: could not list the latest memories", err);
    return [];
  }
}

/** Whether a recipe has a published memory, for the link to its album on the recipe page (PRD-18). False if
 *  PocketBase fails: the link is left out. */
export async function hasRecipeMemories(recipeId: string, pb: PocketBase = serverPb()): Promise<boolean> {
  try {
    const res = await pb.collection("notes").getList(1, 1, {
      filter: pb.filter('status = "published" && recipe = {:id}', { id: recipeId }),
      fields: "id",
      skipTotal: true,
    });
    return res.items.length > 0;
  } catch (err) {
    console.error("recipe page: could not look for the memories of", recipeId, err);
    return false;
  }
}
