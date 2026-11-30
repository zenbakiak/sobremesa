// The taxonomy of the public pages, cached (PRD-22). Apart from taxonomy.ts, which the browser loads too (the
// editor), because a 'use cache' function can't be part of the browser's bundle.
import { cacheLife, cacheTag } from "next/cache";
import { publicLife, publicRead, tags } from "./cache";
import { serverPb } from "./pb";
import { fetchTaxonomy, type TaxonomyData } from "./taxonomy";

/** Every taxonomy and term. A PocketBase error yields no taxonomy (the page shows no filters) instead of breaking it.
 *  With the edge on it is thrown instead (publicRead). */
export const getPublicTaxonomy = (): Promise<TaxonomyData> =>
  publicRead(cachedTaxonomy, { taxonomies: [], terms: [] }, "taxonomy: could not load taxonomies and terms");

async function cachedTaxonomy() {
  "use cache";
  cacheLife(publicLife);
  cacheTag(tags.taxonomy);
  return fetchTaxonomy(serverPb());
}
