// /plataforma/taxonomia: the taxonomies and their values (terms), read and written by admins with the SDK, plus what
// uses each term, the move of those uses to another term (issue #152) and their removal (issue #154, docs/api.md). The API rules let only admins
// write `taxonomies` and `terms`; the server drops the cached public pages on save.

import { queryOptions } from "@tanstack/react-query";
import type { Taxonomy, Term } from "@sobremesa/shared";
import { pb } from "@/lib/pb";
import { type TaxonomyValues, type TermValues, taxonomyBody, termBody } from "./schema";
import type { TermCleared, TermUsage, TermUse } from "./terms";

export const TAXONOMIES_KEY = ["taxonomies"] as const;
export const TERMS_KEY = ["terms"] as const;
export const USAGE_KEY = ["termUsage"] as const;

/** Every taxonomy, hidden ones included, in their order. */
export const taxonomiesQuery = () =>
  queryOptions({
    queryKey: TAXONOMIES_KEY,
    queryFn: () => pb().collection("taxonomies").getFullList<Taxonomy>({ sort: "sort", requestKey: null }),
  });

/** Every term, inactive ones included, in their order. */
export const termsQuery = () =>
  queryOptions({
    queryKey: TERMS_KEY,
    queryFn: () => pb().collection("terms").getFullList<Term>({ sort: "sort", requestKey: null }),
  });

/** What a visibility box changes: `hidden` of a taxonomy or `active` of a term. */
export type VisibilityChange =
  | { collection: "taxonomies"; id: string; patch: { hidden: boolean } }
  | { collection: "terms"; id: string; patch: { active: boolean } };

export const saveVisibility = ({ collection, id, patch }: VisibilityChange) =>
  pb().collection(collection).update(id, patch);

/** What uses each term, every term included (zeros too). */
export const usageQuery = () =>
  queryOptions({
    queryKey: USAGE_KEY,
    queryFn: () => pb().send<TermUsage>("/api/sobremesa/terms/usage", { requestKey: null }),
  });

/** Creates the taxonomy, or updates `taxonomy`. */
export function saveTaxonomy(values: TaxonomyValues, taxonomy?: Taxonomy) {
  const taxonomies = pb().collection("taxonomies");
  const body = taxonomyBody(values, taxonomy);
  return taxonomy ? taxonomies.update<Taxonomy>(taxonomy.id, body) : taxonomies.create<Taxonomy>(body);
}

export const saveTaxonomySort = ({ id, sort }: { id: string; sort: number }) =>
  pb().collection("taxonomies").update<Taxonomy>(id, { sort });

export const deleteTaxonomy = (id: string) => pb().collection("taxonomies").delete(id);

/** Creates a term in `taxonomy`, or updates `term`. */
export function saveTerm(values: TermValues, taxonomy: string, term?: Term) {
  const terms = pb().collection("terms");
  const body = termBody(values, taxonomy, term);
  return term ? terms.update<Term>(term.id, body) : terms.create<Term>(body);
}

export const saveTermSort = ({ id, sort }: { id: string; sort: number }) =>
  pb().collection("terms").update<Term>(id, { sort });

export const deleteTerm = (id: string) => pb().collection("terms").delete(id);

/** Passes everything that uses term `id` to term `to`; answers how many records of each kind changed. */
export const moveTerm = (id: string, to: string) =>
  pb().send<TermUse>(`/api/sobremesa/terms/${encodeURIComponent(id)}/move`, {
    method: "POST",
    body: { to },
    requestKey: null,
  });

/** Takes term `id` off every recipe and memory that has it; answers how many of each lost it. */
export const clearTerm = (id: string) =>
  pb().send<TermCleared>(`/api/sobremesa/terms/${encodeURIComponent(id)}/clear`, {
    method: "POST",
    requestKey: null,
  });
