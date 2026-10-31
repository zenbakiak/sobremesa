// State of /buscar in its URL (shareable): `?q=machacado&terms=season:cuaresma_mx,region:sur_nl&ingredients=huevo`.
// Tested in params.test.ts.

import type { Difficulty } from "@sobremesa/shared";
import type { ActiveFilter } from "@/components/ActiveFilters";
import { label, t } from "@/lib/i18n";
import { parseTermRefs, resolveTermRefs, termRef, type TaxonomyData } from "@/lib/taxonomy";

export const DIFFICULTIES: Difficulty[] = ["easy", "intermediate", "advanced"];

export type SearchState = {
  q: string;
  /** Term refs ("taxonomía:valor"): any term of a taxonomy, every taxonomy (GET /api/sobremesa/search). */
  refs: string[];
  /** Ingredient keys; a recipe must have all of them. */
  ingredients: string[];
  difficulty: Difficulty | "";
  page: number;
};

type SearchParams = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** Ingredient keys from a query string value: repeated (a form) or comma-separated (a link). */
function parseKeys(value: string | string[] | undefined): string[] {
  const parts = (Array.isArray(value) ? value : [value ?? ""]).flatMap((v) => v.split(","));
  return [...new Set(parts.map((p) => p.trim()).filter((p) => /^[\w-]+$/.test(p)))];
}

export function parseSearchParams(sp: SearchParams): SearchState {
  const page = /^\d+$/.test(first(sp.page)) ? Number(first(sp.page)) : 1;
  const difficulty = first(sp.difficulty);
  return {
    q: first(sp.q).trim(),
    refs: parseTermRefs(sp.terms),
    ingredients: parseKeys(sp.ingredients),
    difficulty: DIFFICULTIES.find((d) => d === difficulty) ?? "",
    page: page >= 1 ? page : 1,
  };
}

/** Query string of a search (without "?"); empty values and page 1 are left out so each state has one URL. */
export function buildSearchParams({
  q = "",
  refs = [],
  ingredients = [],
  difficulty = "",
  page = 1,
}: Partial<SearchState>) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (refs.length) params.set("terms", refs.join(","));
  if (ingredients.length) params.set("ingredients", ingredients.join(","));
  if (difficulty) params.set("difficulty", difficulty);
  if (page > 1) params.set("page", String(page));
  return params.toString().replaceAll("%3A", ":").replaceAll("%2C", ",");
}

export function searchHref(state: Partial<SearchState>) {
  const qs = buildSearchParams(state);
  return qs ? `/buscar?${qs}` : "/buscar";
}

/** Whether the URL asks for anything beyond the bare page (then it is not indexed). */
export const hasSearch = (s: SearchState) =>
  Boolean(s.q || s.refs.length || s.ingredients.length || s.difficulty || s.page > 1);

/** The chips of a search: each term, ingredient and the difficulty, with the link to the search without it.
 *  Terms and ingredients the catalog doesn't know are left out (the API ignores them too). */
export function searchChips(
  s: SearchState,
  taxonomy: TaxonomyData,
  ingredients: { key: string; name: string }[],
): ActiveFilter[] {
  const base = { ...s, page: 1 };
  const taxKey = new Map(taxonomy.taxonomies.map((tax) => [tax.id, tax.key]));
  const terms = resolveTermRefs(s.refs, taxonomy).map((term) => {
    const ref = termRef(term, taxKey.get(term.taxonomy));
    return {
      key: ref,
      name: label(term.name),
      href: searchHref({ ...base, refs: s.refs.filter((r) => r !== ref) }),
    };
  });
  const names = new Map(ingredients.map((ing) => [ing.key, ing.name]));
  const ings = s.ingredients.flatMap((key) => {
    const name = names.get(key);
    const href = searchHref({ ...base, ingredients: s.ingredients.filter((k) => k !== key) });
    return name ? [{ key: `ingredient:${key}`, name, href }] : [];
  });
  const difficulty = s.difficulty
    ? [
        {
          key: "difficulty",
          name: t(`difficulty.${s.difficulty}`),
          href: searchHref({ ...base, difficulty: "" }),
        },
      ]
    : [];
  return [...terms, ...ings, ...difficulty];
}
