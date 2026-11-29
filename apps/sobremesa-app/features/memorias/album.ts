// The albums (PRD-11 §4): the kind filter of the address (?tipo=), the cards dealt into columns, the "N recuerdos de M
// personas" line and the address of GET /api/sobremesa/memories. Pure, so the pages and the board agree.

import type { MemoryItem, NoteKind } from "@sobremesa/shared";
import { t, tn } from "@/lib/i18n";

/** The filters in their order, by the Spanish name the address carries (?tipo=frases); "todo" is no filter. */
export const KIND_FILTERS = [
  ["todo", null],
  ["memorias", "memory"],
  ["poemas", "poem"],
  ["frases", "quote"],
  ["fotos", "photo_set"],
  ["ilustraciones", "illustration_set"],
  ["videos", "video"],
  ["audios", "audio"],
] as const satisfies readonly (readonly [string, NoteKind | null])[];

export type KindFilter = (typeof KIND_FILTERS)[number][0];

/** The filter of `?tipo=`; anything else (missing, repeated, unknown) is "todo". */
export function parseKindFilter(tipo: string | string[] | undefined): KindFilter {
  const found = KIND_FILTERS.find(([name]) => name === tipo);
  return found ? found[0] : "todo";
}

/** The `kind` the API filters by, or undefined for "todo". */
export const filterKind = (filter: KindFilter): NoteKind | undefined =>
  KIND_FILTERS.find(([name]) => name === filter)?.[1] ?? undefined;

/** The address of a filter on `base` (/memorias or the album): "todo" is the bare page. */
export const filterHref = (base: string, filter: KindFilter) =>
  filter === "todo" ? base : `${base}?tipo=${filter}`;

/** The album of a recipe. */
export const albumHref = (slug: string) => `/recetas/${encodeURIComponent(slug)}/memorias`;

/** A memory's own page (as useMemoryUrl's memoryHref, which is a client module the server can't call). */
export const memoryPath = (slug: string) => `/memorias/${encodeURIComponent(slug)}`;

/** The form that pastes a memory in the album of `slug` (apps/sobremesa-app/app/(pegar)). */
export const pasteHref = (slug: string) => `/plataforma/recetas/${encodeURIComponent(slug)}/memorias/new`;

/** How many columns the board has: 3 on desktop, 2 on tablets, 1 on phones. */
export const COLUMN_QUERIES = { three: "(min-width: 64rem)", two: "(min-width: 48rem)" };

/** Deals the cards into `n` columns in order (the first card to the first column, the second to the second…), so
 *  the newest stay on top whatever their height. */
export function dealColumns<T>(items: T[], n: number): T[][] {
  const columns: T[][] = Array.from({ length: Math.max(1, n) }, () => []);
  items.forEach((item, i) => columns[i % columns.length].push(item));
  return columns;
}

/** "7 recuerdos de 5 personas", "1 recuerdo de 1 persona". */
export const summaryText = ({ memories, people }: { memories: number; people: number }) =>
  t("album.summary", {
    memories: tn("album.memories", memories),
    people: tn("album.people", people),
  });

/** The query of GET /api/sobremesa/memories. */
export type MemoriesParams = {
  /** A recipe's slug: only its album, with the summary. */
  recipe?: string;
  kind?: NoteKind;
  /** One memory by its slug. */
  slug?: string;
  /** The `next` of the page before. */
  before?: string;
  limit?: number;
};

/** The path of GET /api/sobremesa/memories, without the empty parameters. */
export function memoriesPath(params: MemoriesParams) {
  const query = new URLSearchParams();
  for (const key of ["recipe", "kind", "slug", "before", "limit"] as const) {
    const value = params[key];
    if (value !== undefined && value !== "") query.set(key, String(value));
  }
  const search = query.toString();
  return `/api/sobremesa/memories${search ? `?${search}` : ""}`;
}

/** The title of a memory's own page: its title, or its kind and signature ("Frase de Maru Treviño"). */
export function memoryTitle(item: Pick<MemoryItem, "title" | "kind" | "signature">) {
  if (item.title) return item.title;
  const kind = t(`album.kind.${item.kind || "memory"}`);
  return item.signature ? t("album.kindBy", { kind, signature: item.signature }) : kind;
}

/** A short description for shared links: the text without Markdown marks, cut at a word near 160 characters. */
export function memoryDescription(item: Pick<MemoryItem, "body" | "recipe">) {
  const text = item.body
    .replace(/[#>*_`~]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return t("album.from", { recipe: item.recipe.title });
  if (text.length <= 160) return text;
  const cut = text.slice(0, 160);
  return `${cut.slice(0, cut.lastIndexOf(" ") > 100 ? cut.lastIndexOf(" ") : 160)}…`;
}
