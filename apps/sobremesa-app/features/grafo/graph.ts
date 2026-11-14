// The recipe graph (/grafo, PRD-12): nodes and edges from GET /api/sobremesa/graph (docs/api.md) and the filters
// that are on. Pure; tested in graph.test.ts. GraphCanvas only draws what this returns.

import type { I18nText } from "@sobremesa/shared";
import { label, t, tn } from "@/lib/i18n";

export type GraphData = {
  taxonomies: { key: string; name: I18nText }[];
  terms: { id: string; key: string; name: I18nText; taxonomy: string; parent?: string }[];
  /** `memories` = published memories; older servers leave it out (read as 0). */
  recipes: { id: string; title: string; slug: string; terms: string[] | null; memories?: number }[];
  links: { source: string; target: string; s: number }[];
};

export type NodeKind = "recipe" | "term" | "album";

/** Fill and legend swatch of a node: Tailwind classes of the site palette (literal, so Tailwind sees them). */
export type Swatch = { fill: string; bg: string };

export type GraphNode = {
  id: string;
  kind: NodeKind;
  label: string;
  /** Its type for the tooltip and the screen reader: "Receta", the taxonomy, "Álbum · 3 memorias". */
  type: string;
  href: string;
  /** Radius of a circle, half the side of an album's card. */
  size: number;
  swatch: Swatch;
  /** Its name beside it (terms; recipes while they fit), else only in the tooltip. */
  labelled: boolean;
  /** Memories of an album. */
  count?: number;
};

/** tree: recipe–term and parent–child term; sim: recipe–recipe by likeness; album: recipe–its album. */
export type GraphLink = { source: string; target: string; kind: "tree" | "sim" | "album"; s?: number };

/** The legend's toggles besides one per taxonomy. Taxonomy keys are snake_case, so these never clash. */
export const SIMILAR = "_similar";
export const ALBUMS = "_albums";
/** Ingredients add many nodes; they start off. */
export const INGREDIENT = "ingredient";

export const RECIPE_SWATCH: Swatch = { fill: "fill-cobalto", bg: "bg-cobalto" };
export const ALBUM_SWATCH: Swatch = { fill: "fill-calendula", bg: "bg-calendula" };
/** One per taxonomy, in the API's order; cobalto and caléndula belong to recipes and albums. */
export const TERM_SWATCHES: Swatch[] = [
  { fill: "fill-cielo", bg: "bg-cielo" },
  { fill: "fill-vino", bg: "bg-vino" },
  { fill: "fill-receta-acento", bg: "bg-receta-acento" },
  { fill: "fill-cafe", bg: "bg-cafe" },
  { fill: "fill-receta-linea", bg: "bg-receta-linea" },
  { fill: "fill-entrada-apagado", bg: "bg-entrada-apagado" },
  { fill: "fill-receta-separador", bg: "bg-receta-separador" },
  { fill: "fill-tinta", bg: "bg-tinta" },
];

/** Recipe titles show beside their dot up to this many recipes; past it, on hover or focus. */
export const MAX_LABELLED_RECIPES = 15;

const memoriesOf = (r: GraphData["recipes"][number]) => r.memories ?? 0;

/** Half the side of an album's card: grows with its memories, up to a cap. */
export const albumSize = (memories: number) => Math.min(10 + 2 * memories, 22);

export const albumId = (recipeId: string) => `album:${recipeId}`;

/** /buscar with only this term (the format of features/busqueda/params.ts): `?terms=region:nuevo_leon`, or
 *  `?ingredients=huevo` for an ingredient. */
export function termHref(term: Pick<GraphData["terms"][number], "key" | "taxonomy">) {
  const key = encodeURIComponent(term.key);
  return term.taxonomy === INGREDIENT
    ? `/buscar?ingredients=${key}`
    : `/buscar?terms=${encodeURIComponent(term.taxonomy)}:${key}`;
}

export const recipeHref = (slug: string) => `/recetas/${encodeURIComponent(slug)}`;
export const albumHref = (slug: string) => `${recipeHref(slug)}/memorias`;

/** The swatch of each taxonomy, by its place in the API's list. */
export function taxonomySwatches(data: GraphData) {
  return new Map(data.taxonomies.map((tax, i) => [tax.key, TERM_SWATCHES[i % TERM_SWATCHES.length]]));
}

/** Filters on when the page opens: every taxonomy but ingredients, likeness and albums. */
export const initialFilters = (data: GraphData) =>
  new Set([...data.taxonomies.map((tax) => tax.key).filter((k) => k !== INGREDIENT), SIMILAR, ALBUMS]);

export type LegendItem = { key: string; label: string; swatch?: Swatch; line?: "sim" };

/** The legend's toggles: one per taxonomy, "Parecidas" and "Álbumes". */
export function legend(data: GraphData): LegendItem[] {
  const swatches = taxonomySwatches(data);
  return [
    ...data.taxonomies.map((tax) => ({
      key: tax.key,
      label: label(tax.name),
      swatch: swatches.get(tax.key),
    })),
    { key: SIMILAR, label: t("graph.similar"), line: "sim" as const },
    { key: ALBUMS, label: t("graph.albums"), swatch: ALBUM_SWATCH },
  ];
}

/** Nodes and edges with the filters in `on`: a filter that is off takes its nodes and their edges with it. */
export function buildGraph(data: GraphData, on: ReadonlySet<string>) {
  const swatches = taxonomySwatches(data);
  const taxName = new Map(data.taxonomies.map((tax) => [tax.key, label(tax.name)]));
  const terms = data.terms.filter((term) => on.has(term.taxonomy));
  const termIds = new Set(terms.map((term) => term.id));
  const recipeIds = new Set(data.recipes.map((r) => r.id));
  const labelled = data.recipes.length <= MAX_LABELLED_RECIPES;
  const albums = on.has(ALBUMS) ? data.recipes.filter((r) => memoriesOf(r) > 0) : [];

  const nodes: GraphNode[] = [
    ...data.recipes.map((r): GraphNode => ({
      id: r.id,
      kind: "recipe",
      label: r.title,
      type: t("graph.recipe"),
      href: recipeHref(r.slug),
      size: 8,
      swatch: RECIPE_SWATCH,
      labelled,
    })),
    ...albums.map((r): GraphNode => ({
      id: albumId(r.id),
      kind: "album",
      label: t("graph.albumOf", { recipe: r.title }),
      type: tn("graph.albumType", memoriesOf(r)),
      href: albumHref(r.slug),
      size: albumSize(memoriesOf(r)),
      swatch: ALBUM_SWATCH,
      labelled: false,
      count: memoriesOf(r),
    })),
    ...terms.map((term): GraphNode => ({
      id: term.id,
      kind: "term",
      label: label(term.name),
      type: taxName.get(term.taxonomy) ?? term.taxonomy,
      href: termHref(term),
      size: term.parent ? 9 : 12,
      swatch: swatches.get(term.taxonomy) ?? TERM_SWATCHES[0],
      labelled: true,
    })),
  ];

  const links: GraphLink[] = [
    ...data.recipes.flatMap((r) =>
      (r.terms ?? [])
        .filter((id) => termIds.has(id))
        .map((id): GraphLink => ({ source: id, target: r.id, kind: "tree" })),
    ),
    ...terms.flatMap((term): GraphLink[] =>
      term.parent && termIds.has(term.parent) ? [{ source: term.parent, target: term.id, kind: "tree" }] : [],
    ),
    ...(on.has(SIMILAR)
      ? data.links
          .filter((l) => recipeIds.has(l.source) && recipeIds.has(l.target))
          .map((l): GraphLink => ({ source: l.source, target: l.target, kind: "sim", s: l.s }))
      : []),
    ...albums.map((r): GraphLink => ({ source: r.id, target: albumId(r.id), kind: "album" })),
  ];

  return { nodes, links };
}

/** "7 recetas · 12 clasificaciones · 2 álbumes" (ingredients are not classifications). */
export function graphSummary(data: GraphData) {
  return [
    tn("graph.summary.recipes", data.recipes.length),
    tn("graph.summary.terms", data.terms.filter((term) => term.taxonomy !== INGREDIENT).length),
    tn("graph.summary.albums", data.recipes.filter((r) => memoriesOf(r) > 0).length),
  ].join(" · ");
}

/** The list under the canvas: every recipe by title, with its album when it has memories. */
export function recipeIndex(data: GraphData) {
  return data.recipes
    .map((r) => ({
      id: r.id,
      title: r.title,
      href: recipeHref(r.slug),
      album: memoriesOf(r) > 0 ? { href: albumHref(r.slug), memories: memoriesOf(r) } : null,
    }))
    .sort((a, b) => a.title.localeCompare(b.title, "es"));
}
