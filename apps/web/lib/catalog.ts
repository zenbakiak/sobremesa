import type { SearchPage, Taxonomy, Term } from "@sobremesa/shared";
import type PocketBase from "pocketbase";

export type TaxonomyWithTerms = Taxonomy & { terms: Term[] };

/** Taxonomies with their active terms, in display order. */
export async function taxonomies(pb: PocketBase): Promise<TaxonomyWithTerms[]> {
  const [taxs, terms] = await Promise.all([
    pb.collection("taxonomies").getFullList<Taxonomy>({ sort: "sort" }),
    pb.collection("terms").getFullList<Term>({ sort: "sort", filter: "active = true" }),
  ]);
  return taxs.map((tx) => ({ ...tx, terms: terms.filter((t) => t.taxonomy === tx.id) }));
}

/** Taxonomies worth showing as a picker or facet: at least one active value. */
export const withOptions = (txs: TaxonomyWithTerms[]) => txs.filter((tx) => tx.terms.length > 0);

export type SearchParams = { q?: string; terms?: string[]; ingredients?: string; difficulty?: string; page?: number };

export function search(pb: PocketBase, p: SearchParams): Promise<SearchPage> {
  return pb.send<SearchPage>("/api/sobremesa/search", {
    query: {
      q: p.q ?? "",
      terms: (p.terms ?? []).join(","),
      ingredients: p.ingredients ?? "",
      difficulty: p.difficulty ?? "",
      page: p.page ?? 1,
    },
  });
}
