// State of /recetas in its URL (shareable): `?terms=region:monterrey,season:cuaresma&page=2`. Tested in filters.test.ts.

import { label } from "@/lib/i18n";
import { parseTermRefs, resolveTermRefs, termRef, type TaxonomyData } from "@/lib/taxonomy";

export type ListParams = { page: number; refs: string[] };

type SearchParams = Record<string, string | string[] | undefined>;

/** Page (a positive integer, else 1) and term refs ("taxonomía:valor") of the list. */
export function parseListParams(sp: SearchParams): ListParams {
  const raw = Array.isArray(sp.page) ? sp.page[0] : sp.page;
  const page = /^\d+$/.test(raw ?? "") ? Number(raw) : 1;
  return { page: page >= 1 ? page : 1, refs: parseTermRefs(sp.terms) };
}

/** Link to the list; page 1 and an empty filter are left out so each state has one URL. */
export function recipesHref({ page = 1, refs }: Partial<ListParams>): string {
  const params = new URLSearchParams();
  if (refs?.length) params.set("terms", refs.join(","));
  if (page > 1) params.set("page", String(page));
  const qs = params.toString().replaceAll("%3A", ":").replaceAll("%2C", ",");
  return qs ? `/recetas?${qs}` : "/recetas";
}

/** The terms the list is filtered by: their names for the chips and their ids for the query. */
export function resolveFilters(refs: string[], taxonomy: TaxonomyData) {
  const terms = resolveTermRefs(refs, taxonomy);
  const taxKey = new Map(taxonomy.taxonomies.map((tax) => [tax.id, tax.key]));
  return {
    active: terms.map((term) => ({ ref: termRef(term, taxKey.get(term.taxonomy)), name: label(term.name) })),
    termIds: terms.map((term) => term.id),
  };
}
