// Where the moderation queue lives (PRD-07 §7): one tab per collection, each with its own path, so the tab, the
// search and the page are all in the URL (`/plataforma/moderacion/memorias?q=abuela&pagina=2`). The search and
// the page use the same parameters as Mis recetas (../params.ts). Tested in params.test.ts.

/** What is moderated: recipes and memories (the `notes` collection). */
export type ReviewKind = "recipes" | "notes";
export const REVIEW_KINDS: ReviewKind[] = ["recipes", "notes"];

/** The queue of each tab. */
export const QUEUE_BASE: Record<ReviewKind, string> = {
  recipes: "/plataforma/moderacion",
  notes: "/plataforma/moderacion/memorias",
};

/** The review page of one record. */
export function reviewHref(kind: ReviewKind, id: string) {
  return `/plataforma/moderacion/${kind === "recipes" ? "recetas" : "memorias"}/${encodeURIComponent(id)}`;
}
