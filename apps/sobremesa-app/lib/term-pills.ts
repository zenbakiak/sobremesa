// The term pills of /recetas and /buscar (docs/diseno/contexto/recetas-2/): "Todas", the terms with the most published
// recipes and "Otros", a panel with every visible taxonomy. One term at a time, named in the URL. Pure; tested in
// term-pills.test.ts.

import { t } from "./i18n";
import { resolveTermRefs, taxonomyFilters, termRef, type FilterTerm, type TaxonomyData } from "./taxonomy";

/** Terms in the row after "Todas". */
export const POPULAR_TERMS = 7;

/** The `limit` terms that show as pills (active, of a visible taxonomy) with the most recipes, most first, ties by
 *  name. `recipeTerms` holds the term ids of each published recipe; terms no recipe has are left out. */
export function popularTerms(
  recipeTerms: string[][],
  taxonomy: TaxonomyData,
  limit = POPULAR_TERMS,
): FilterTerm[] {
  const visible = new Map(
    taxonomyFilters(taxonomy).flatMap((tax) => tax.terms.map((term) => [term.ref, term])),
  );
  const taxKey = new Map(taxonomy.taxonomies.map((tax) => [tax.id, tax.key]));
  const byId = new Map(
    taxonomy.terms.flatMap((term) => {
      const pill = visible.get(termRef(term, taxKey.get(term.taxonomy)));
      return pill ? [[term.id, pill] as const] : [];
    }),
  );
  const counts = new Map<FilterTerm, number>();
  for (const ids of recipeTerms)
    for (const id of new Set(ids)) {
      const pill = byId.get(id);
      if (pill) counts.set(pill, (counts.get(pill) ?? 0) + 1);
    }
  return [...counts]
    .sort(([a, n], [b, m]) => m - n || a.name.localeCompare(b.name, "es"))
    .slice(0, limit)
    .map(([term]) => term);
}

/** The term named by `ref` with its id, or null. Only a term that shows as a pill counts (active, of a visible
 *  taxonomy): an inactive or hidden one, like a ref no term has, filters nothing and the page shows every recipe. */
export function selectedTerm(ref: string, taxonomy: TaxonomyData): (FilterTerm & { id: string }) | null {
  const visible = taxonomyFilters(taxonomy)
    .flatMap((tax) => tax.terms)
    .find((term) => term.ref === ref);
  const [term] = visible ? resolveTermRefs([ref], taxonomy) : [];
  return term && visible ? { id: term.id, ...visible } : null;
}

export type Pill = FilterTerm & { href: string; current: boolean };

export type TermPillsData = {
  /** "Todas" (ref "") and the popular terms. */
  row: Pill[];
  /** The panel of "Otros": each visible taxonomy and its active terms. */
  groups: { key: string; name: string; terms: Pill[] }[];
  /** "Otros", or "Otros: <término>" marked when the chosen term is not in the row. */
  other: { label: string; current: boolean };
};

/** What the pills show. `selected` is the term the page is filtered by (null for every recipe); `hrefFor(ref)` is the
 *  page filtered by `ref` ("" for every recipe). */
export function termPills({
  popular,
  taxonomy,
  selected,
  hrefFor,
}: {
  popular: FilterTerm[];
  taxonomy: TaxonomyData;
  selected: FilterTerm | null;
  hrefFor: (ref: string) => string;
}): TermPillsData {
  const chosen = selected?.ref ?? "";
  const pill = (term: FilterTerm): Pill => ({
    ...term,
    href: hrefFor(term.ref),
    current: term.ref === chosen,
  });
  const outside = selected && !popular.some((term) => term.ref === selected.ref) ? selected : null;
  return {
    row: [pill({ ref: "", name: t("recipes.all") }), ...popular.map(pill)],
    groups: taxonomyFilters(taxonomy).map((tax) => ({
      key: tax.key,
      name: tax.name,
      terms: tax.terms.map(pill),
    })),
    other: {
      label: outside ? t("recipes.otherTerm", { name: outside.name }) : t("recipes.other"),
      current: outside !== null,
    },
  };
}
