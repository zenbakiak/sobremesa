import type PocketBase from "pocketbase";
import type { Taxonomy, Term } from "@sobremesa/shared";
import { label } from "./i18n";
import { serverPb } from "./pb";

// The taxonomy is data (CLAUDE.md): filters are built from `taxonomies` and `terms`, never from a list in code.
// In URLs a term is named "taxonomía:valor" (`region:monterrey`), as GET /api/sobremesa/search does (docs/api.md),
// because `terms.key` is only unique within its taxonomy.

/** Classifies ingredients (`ingredients.category`), not recipes: it never makes sense as a recipe filter. */
const INGREDIENT_TAXONOMY = "ingredient_category";

export type TaxonomyData = { taxonomies: Taxonomy[]; terms: Term[] };
export type FilterTerm = { ref: string; name: string };
export type TaxonomyFilter = { key: string; name: string; terms: FilterTerm[] };

/** "taxonomía:valor" of a term; empty when its taxonomy is unknown. */
export function termRef(term: Pick<Term, "key">, taxonomyKey: string | undefined) {
  return taxonomyKey ? `${taxonomyKey}:${term.key}` : "";
}

/** Term refs from a query string value: repeated (`?terms=a&terms=b`, a form) or comma-separated (a link). */
export function parseTermRefs(value: string | string[] | undefined): string[] {
  const parts = (Array.isArray(value) ? value : [value ?? ""]).flatMap((v) => v.split(","));
  return [...new Set(parts.map((p) => p.trim()).filter((p) => /^[\w-]+:[\w-]+$/.test(p)))];
}

/** Visible taxonomies in their order with their active terms; taxonomies without active terms are left out.
 *  Admins hide a taxonomy (`hidden`) or one of its values (`active` off) in /plataforma/taxonomia. */
export function taxonomyFilters({ taxonomies, terms }: TaxonomyData): TaxonomyFilter[] {
  return [...taxonomies]
    .filter((tax) => tax.key !== INGREDIENT_TAXONOMY && !tax.hidden)
    .sort((a, b) => a.sort - b.sort)
    .map((tax) => ({
      key: tax.key,
      name: label(tax.name),
      terms: terms
        .filter((term) => term.taxonomy === tax.id && term.active)
        .sort((a, b) => a.sort - b.sort || label(a.name).localeCompare(label(b.name), "es"))
        .map((term) => ({ ref: termRef(term, tax.key), name: label(term.name) })),
    }))
    .filter((tax) => tax.terms.length > 0);
}

/** Whether a recipe or memory shows this term as a chip: it is active and its taxonomy, when expanded
 *  (`expand=terms.taxonomy`), is not hidden. The record still lists and matches it; only the chip goes. */
export function isVisibleTerm(term: Pick<Term, "active" | "expand">): boolean {
  return term.active && !term.expand?.taxonomy?.hidden;
}

/** The terms of `terms` that show as chips (isVisibleTerm), in their order. */
export const visibleTerms = <T extends Pick<Term, "active" | "expand">>(terms: T[] | undefined): T[] =>
  (terms ?? []).filter(isVisibleTerm);

/** The terms named by `refs`, inactive ones included (a recipe still links to them); unknown refs are dropped. */
export function resolveTermRefs(refs: string[], { taxonomies, terms }: TaxonomyData): Term[] {
  const taxKey = new Map(taxonomies.map((tax) => [tax.id, tax.key]));
  const byRef = new Map(terms.map((term) => [termRef(term, taxKey.get(term.taxonomy)), term]));
  return refs.flatMap((ref) => byRef.get(ref) ?? []);
}

/** Every taxonomy and term; throws on a PocketBase error. */
export async function fetchTaxonomy(pb: PocketBase): Promise<TaxonomyData> {
  const [taxonomies, terms] = await Promise.all([
    pb.collection("taxonomies").getFullList<Taxonomy>({ sort: "sort" }),
    pb.collection("terms").getFullList<Term>({ sort: "sort" }),
  ]);
  return { taxonomies, terms };
}

/** Every taxonomy and term. A PocketBase error yields no taxonomy (the page shows no filters) instead of breaking it.
 *  The public pages read it through public-taxonomy.ts, cached. */
export async function getTaxonomy(pb: PocketBase = serverPb()): Promise<TaxonomyData> {
  try {
    return await fetchTaxonomy(pb);
  } catch (err) {
    console.error("taxonomy: could not load taxonomies and terms", err);
    return { taxonomies: [], terms: [] };
  }
}
