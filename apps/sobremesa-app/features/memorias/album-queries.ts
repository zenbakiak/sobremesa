// The albums in the browser (ADR-0010): the pages after the first, with TanStack Query. The browser sends the
// visitor's id (lib/stats.ts), so each card comes with its ♥ already known.

import { infiniteQueryOptions } from "@tanstack/react-query";
import type PocketBase from "pocketbase";
import { ClientResponseError } from "pocketbase";
import type { MemoriesPage } from "@sobremesa/shared";
import { pb } from "@/lib/pb";
import { visitorId, visitorStore } from "@/lib/stats";
import { memoriesPath, type MemoriesParams } from "./album";

/** A page of memories; null when the server says 404 (the recipe or the memory is not published). The server
 *  components read the first page with it too (memories-api.ts), which keeps that file out of the browser's bundle
 *  ('use cache', PRD-22). */
export async function fetchMemories(
  client: PocketBase,
  params: MemoriesParams,
  headers?: Record<string, string>,
): Promise<MemoriesPage | null> {
  try {
    return await client.send<MemoriesPage>(memoriesPath(params), { headers, requestKey: null });
  } catch (err) {
    if (err instanceof ClientResponseError && err.status === 404) return null;
    throw err;
  }
}

/** Every page of an album as the browser loads them, newest first; each next page from the cursor of the last.
 *  Its items bring `liked` (and `saved` with a session), which the cards take as their seed instead of asking. */
export const memoriesInfiniteQuery = (recipe: string | undefined, kind: MemoriesParams["kind"]) =>
  infiniteQueryOptions({
    queryKey: ["memories", recipe ?? "", kind ?? ""],
    queryFn: async ({ pageParam }) => {
      const page = await fetchMemories(
        pb(),
        { recipe, kind, before: pageParam || undefined },
        { "X-Visitor": visitorId(visitorStore()) },
      );
      if (!page) throw new Error("El álbum ya no está publicado.");
      return page;
    },
    initialPageParam: "",
    getNextPageParam: (last) => last.next ?? undefined,
  });
