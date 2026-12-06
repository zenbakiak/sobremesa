// What the term rows of /plataforma/taxonomia work out from the lists: where a term can move, whether it can be
// deleted and the sorts after moving one up or down. The server still decides. Tested in terms.test.ts.

import { fold, type Term } from "@sobremesa/shared";
import { label, tn } from "@/lib/i18n";

/** GET /api/sobremesa/terms/usage: what uses each term. */
export type TermUse = { recipes: number; notes: number; ingredients: number; children: number };
export type TermUsage = Record<string, TermUse>;

export const NO_USE: TermUse = { recipes: 0, notes: 0, ingredients: 0, children: 0 };

const KINDS = ["recipes", "notes", "ingredients", "children"] as const;

/** "2 recetas, 1 memoria", plus the ingredients and child terms when there are any. */
export const usesText = (use: TermUse) =>
  KINDS.filter((k) => use[k] || k === "recipes" || k === "notes")
    .map((k) => tn(`taxonomyAdmin.${k}`, use[k]))
    .join(", ");

/** What a move changed, naming only what there was: "2 recetas y 1 valor hijo"; "" when nothing. */
export function movedText(moved: TermUse) {
  const parts = KINDS.filter((k) => moved[k]).map((k) => tn(`taxonomyAdmin.${k}`, moved[k]));
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} y ${parts.at(-1)}` : (parts[0] ?? "");
}

export const inUse = (use: TermUse) => use.recipes + use.notes + use.ingredients + use.children > 0;

/** The ids of the terms under `id` (children, their children…). */
function descendants(terms: Term[], id: string) {
  const found = new Set<string>();
  let level = [id];
  while (level.length) {
    level = terms.filter((t) => level.includes(t.parent) && !found.has(t.id)).map((t) => t.id);
    level.forEach((x) => found.add(x));
  }
  return found;
}

/** Where `from` can move: the other terms of its taxonomy that are not under it, whose name or key has `query`
 *  (accents and case aside). */
export function moveTargets(terms: Term[], from: Term, query = "") {
  const under = descendants(terms, from.id);
  const q = fold(query);
  return terms.filter(
    (t) =>
      t.taxonomy === from.taxonomy &&
      t.id !== from.id &&
      !under.has(t.id) &&
      (fold(label(t.name)).includes(q) || t.key.includes(q)),
  );
}

/** The new `sort` of each term that changes when `id` goes one place up (-1) or down (1) in `terms` (one taxonomy,
 *  in order). The list is renumbered 0, 1, 2… so equal sorts still swap; nothing changes at either end. */
export function reorder(terms: Term[], id: string, step: -1 | 1) {
  const i = terms.findIndex((t) => t.id === id);
  const j = i + step;
  if (i < 0 || j < 0 || j >= terms.length) return [];
  const order = [...terms];
  [order[i], order[j]] = [order[j], order[i]];
  return order.flatMap((t, sort) => (t.sort === sort ? [] : [{ id: t.id, sort }]));
}
