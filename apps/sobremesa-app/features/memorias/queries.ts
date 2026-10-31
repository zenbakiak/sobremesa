import type PocketBase from "pocketbase";
import type { Note, Term, User } from "@sobremesa/shared";
import { serverPb } from "@/lib/pb";

/** A memory (note) as the cards show it: author and classification terms expanded. */
export type MemoryCardData = Note & { expand?: { author?: User; terms?: Term[] } };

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
