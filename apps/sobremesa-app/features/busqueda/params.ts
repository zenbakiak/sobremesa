// State of /buscar in its URL (shareable): `?q=machacado&terms=season:cuaresma_mx`. Tested in params.test.ts.

import { parseTermRefs } from "@/lib/taxonomy";

export type SearchState = {
  q: string;
  /** One term ref ("taxonomía:valor"), or "" for every recipe (the pills of docs/diseno/contexto/recetas-2/). */
  term: string;
  page: number;
};

type SearchParams = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** Text, term and page. One term at a time: an old link with several (`terms=a,b`) keeps the first. The old
 *  `ingredients` and `difficulty` filters are ignored (the page no longer offers them). */
export function parseSearchParams(sp: SearchParams): SearchState {
  const page = /^\d+$/.test(first(sp.page)) ? Number(first(sp.page)) : 1;
  return {
    q: first(sp.q).trim(),
    term: parseTermRefs(sp.terms)[0] ?? "",
    page: page >= 1 ? page : 1,
  };
}

/** Query string of a search (without "?"); empty values and page 1 are left out so each state has one URL. */
export function buildSearchParams({ q = "", term = "", page = 1 }: Partial<SearchState>) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (term) params.set("terms", term);
  if (page > 1) params.set("page", String(page));
  return params.toString().replaceAll("%3A", ":");
}

export function searchHref(state: Partial<SearchState>) {
  const qs = buildSearchParams(state);
  return qs ? `/buscar?${qs}` : "/buscar";
}

/** Whether the URL asks for anything beyond the bare page (then it is not indexed). */
export const hasSearch = (s: SearchState) => Boolean(s.q || s.term || s.page > 1);
