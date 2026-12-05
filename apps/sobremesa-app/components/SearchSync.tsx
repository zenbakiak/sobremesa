"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { sortedQuery } from "@/lib/query-string";

/** Drop into a server-rendered page that filters by its query string: renders it again (router.refresh) when the
 *  address, still at the page's `path`, asks for another query than the one it was rendered with. At another path
 *  it does nothing: the memory viewer writes /memorias/<slug> over the album without leaving it (useMemoryUrl).
 *  With htmlLimitedBots matching every client (next.config.ts), Next answers each prefetch with the whole page and
 *  the router keeps it for every query of that page, so a filter link (?tipo=, ?terms=) clicked after arriving by a
 *  prefetched link changed the address and nothing else (e2e/filtros.spec.ts). */
export function SearchSync({
  path,
  rendered,
}: {
  path: string;
  rendered: Record<string, string | string[] | undefined>;
}) {
  const router = useRouter();
  const query = sortedQuery(useSearchParams());
  const stale = usePathname() === path && query !== sortedQuery(rendered);
  useEffect(() => {
    if (stale) router.refresh();
  }, [stale, router]);
  return null;
}
