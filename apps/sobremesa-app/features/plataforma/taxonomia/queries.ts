// /plataforma/taxonomia: which taxonomies and values the public site shows, read and written by admins with the SDK.
// The API rules let only admins update `taxonomies` and `terms`; the server drops the cached public pages on save.

import { queryOptions } from "@tanstack/react-query";
import type { Taxonomy, Term } from "@sobremesa/shared";
import { pb } from "@/lib/pb";

export const TAXONOMIES_KEY = ["taxonomies"] as const;
export const TERMS_KEY = ["terms"] as const;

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
