// The albums in the browser (ADR-0010): the pages after the first, with TanStack Query. The browser sends the
// visitor's id (lib/stats.ts), so each card comes with its ♥ already known.

import { infiniteQueryOptions } from "@tanstack/react-query";
import { pb } from "@/lib/pb";
import { visitorId, visitorStore } from "@/lib/stats";
import type { MemoriesParams } from "./album";
import { fetchMemories } from "./memories-api";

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
