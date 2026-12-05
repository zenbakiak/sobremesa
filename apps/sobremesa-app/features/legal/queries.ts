import { cacheLife, cacheTag } from "next/cache";
import { cache } from "react";
import { ClientResponseError } from "pocketbase";
import type { LegalPage } from "@sobremesa/shared";
import { publicLife, publicRead, tags } from "@/lib/cache";
import { serverPb } from "@/lib/pb";

/** A legal page (issue #91) by slug, or null when there is none. Memoized per request: metadata and page share one
 *  fetch. A PocketBase error other than "not found" is logged and also yields null (a 404 instead of a broken page);
 *  with the edge on it is thrown instead, so the edge never keeps that 404 (lib/cache.ts publicRead). */
export const getLegalPage = cache((slug: string) =>
  publicRead(() => cachedLegalPage(slug), null, "legal: could not load", slug),
);

async function cachedLegalPage(slug: string): Promise<LegalPage | null> {
  "use cache";
  cacheLife(publicLife);
  cacheTag(tags.legal);
  const pb = serverPb();
  try {
    return await pb
      .collection("legal_pages")
      .getFirstListItem<LegalPage>(pb.filter("slug = {:slug}", { slug }));
  } catch (err) {
    if (err instanceof ClientResponseError && err.status === 404) return null;
    throw err;
  }
}
