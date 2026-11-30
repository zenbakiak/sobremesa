// The recipe graph for /grafo: GET /api/sobremesa/graph (docs/api.md), read on the server.

import { cacheLife, cacheTag } from "next/cache";
import { publicLife, publicRead, tags } from "@/lib/cache";
import { serverPb } from "@/lib/pb";
import type { GraphData } from "./graph";

/** The graph of the published recipes, or null when PocketBase fails (the page shows a notice). With the edge on it is thrown instead (lib/cache.ts publicRead). */
export const getGraph = (): Promise<GraphData | null> =>
  publicRead(cachedGraph, null, "graph: could not load");

async function cachedGraph() {
  "use cache";
  cacheLife(publicLife);
  cacheTag(tags.recipes, tags.taxonomy, tags.notes);
  return serverPb().send<GraphData>("/api/sobremesa/graph", { requestKey: null });
}
