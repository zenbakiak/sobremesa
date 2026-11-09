// State of an author's list (/plataforma/recetas, /plataforma/memorias) in its URL: `?q=tamales&estado=borrador&pagina=2`.
// Tested in params.test.ts.

import type { RecipeStatus } from "@sobremesa/shared";

/** The statuses in the order of the filter, with their value in the URL (Spanish, like the rest of the URL). */
export const STATUS_PARAM: Record<RecipeStatus, string> = {
  draft: "borrador",
  in_review: "en-revision",
  published: "publicada",
  archived: "archivada",
};
export const STATUSES = Object.keys(STATUS_PARAM) as RecipeStatus[];

export type ListState = { q: string; status: RecipeStatus | ""; page: number };

type SearchParams = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export function parseListParams(sp: SearchParams): ListState {
  const estado = first(sp.estado);
  const page = /^\d+$/.test(first(sp.pagina)) ? Number(first(sp.pagina)) : 1;
  return {
    q: first(sp.q).trim(),
    status: STATUSES.find((s) => STATUS_PARAM[s] === estado) ?? "",
    page: page >= 1 ? page : 1,
  };
}

/** `base` with the state's query string; empty values and page 1 are left out so each state has one URL. */
export function listHref(base: string, { q = "", status = "", page = 1 }: Partial<ListState>) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (status) params.set("estado", STATUS_PARAM[status]);
  if (page > 1) params.set("pagina", String(page));
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}
