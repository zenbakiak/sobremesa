// The recipe graph for /grafo: GET /api/sobremesa/graph (docs/api.md), read on the server.

import { serverPb } from "@/lib/pb";
import type { GraphData } from "./graph";

/** The graph of the published recipes, or null when PocketBase fails (the page shows a notice). */
export async function getGraph(): Promise<GraphData | null> {
  try {
    return await serverPb().send<GraphData>("/api/sobremesa/graph", { requestKey: null });
  } catch (err) {
    console.error("graph: could not load", err);
    return null;
  }
}
