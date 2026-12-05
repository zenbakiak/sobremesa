// State of /recetas in its URL (shareable): `?terms=region:monterrey&page=2`. Tested in filters.test.ts.

import { parseTermRefs } from "@/lib/taxonomy";

/** `term` is one term ref ("taxonomía:valor"), or "" for every recipe. */
export type ListParams = { page: number; term: string };

type SearchParams = Record<string, string | string[] | undefined>;

/** Page (a positive integer, else 1) and term of the list. One term at a time: an old link with several
 *  (`terms=a,b`) keeps the first. */
export function parseListParams(sp: SearchParams): ListParams {
  const raw = Array.isArray(sp.page) ? sp.page[0] : sp.page;
  const page = /^\d+$/.test(raw ?? "") ? Number(raw) : 1;
  return { page: page >= 1 ? page : 1, term: parseTermRefs(sp.terms)[0] ?? "" };
}

/** Link to the list; page 1 and an empty filter are left out so each state has one URL. */
export function recipesHref({ page = 1, term }: Partial<ListParams>): string {
  const params = new URLSearchParams();
  if (term) params.set("terms", term);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString().replaceAll("%3A", ":");
  return qs ? `/recetas?${qs}` : "/recetas";
}
