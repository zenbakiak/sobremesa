import { cache, type CSSProperties } from "react";
import type PocketBase from "pocketbase";
import { ClientResponseError } from "pocketbase";
import type { Recipe, Term } from "@sobremesa/shared";
import type { RecipeCardData } from "@/components/RecipeCard";
import { serverPb } from "@/lib/pb";

export const LATEST_RECIPES_LIMIT = 7;

/** List options for the newest published recipes. The API rules already hide drafts from anonymous visitors;
 *  the filter keeps a signed-in author's own drafts off the home page too. */
export function latestRecipesQuery() {
  return {
    page: 1,
    perPage: LATEST_RECIPES_LIMIT,
    options: { filter: 'status = "published"', sort: "-published_at", expand: "author,terms" },
  };
}

/** Newest published recipes for server components. A PocketBase error yields an empty list (the section shows its
 *  empty state) instead of breaking the page. */
export async function getLatestRecipes(pb: PocketBase = serverPb()): Promise<RecipeCardData[]> {
  const { page, perPage, options } = latestRecipesQuery();
  try {
    const res = await pb.collection("recipes").getList<RecipeCardData>(page, perPage, options);
    return res.items;
  } catch (err) {
    console.error("home: could not list the latest recipes", err);
    return [];
  }
}

export const RECIPES_PER_PAGE = 24;

/** PocketBase filter for published recipes with every term in `termIds`. Each term is its own `terms ~ id`, joined
 *  with &&: `terms.id ?= a && terms.id ?= b` would test both on the same related term and never match (CLAUDE.md). */
export function publishedWithTerms(termIds: string[]) {
  return ['status = "published"', ...termIds.map((id) => `terms ~ ${JSON.stringify(id)}`)].join(" && ");
}

/** List options for one page of /recetas, newest first. */
export function recipeListQuery({ page, termIds }: { page: number; termIds: string[] }) {
  return {
    page,
    perPage: RECIPES_PER_PAGE,
    options: { filter: publishedWithTerms(termIds), sort: "-published_at,-created", expand: "author,terms" },
  };
}

export type RecipePage = { items: RecipeCardData[]; page: number; totalPages: number; totalItems: number };

/** One page of published recipes. A PocketBase error yields an empty page (the list shows its empty state). */
export async function getRecipeList(
  params: { page: number; termIds: string[] },
  pb: PocketBase = serverPb(),
): Promise<RecipePage> {
  const { page, perPage, options } = recipeListQuery(params);
  try {
    const res = await pb.collection("recipes").getList<RecipeCardData>(page, perPage, options);
    return { items: res.items, page: res.page, totalPages: res.totalPages, totalItems: res.totalItems };
  } catch (err) {
    console.error("recipes: could not list recipes", err);
    return { items: [], page, totalPages: 0, totalItems: 0 };
  }
}

/** A recipe as its page shows it: the card's data, with each term's taxonomy expanded too (for links, JSON-LD and the
 *  postcard's region), and the color of its hero panel ("rgba(r, g, b, a)", set by the server from the cover; PRD-10).
 *  `memory` is public since PRD-10: the postcard shows it, so the fetch below must keep every field. */
export type RecipeDetail = RecipeCardData & { color?: string };

const RGBA = /^rgba\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(0|1|0?\.\d+|1\.0+)\s*\)$/;

/** The recipe's panel color as the variable the page sets on its <article> (`--color-receta-panel`), or nothing when
 *  it is missing or not a valid `rgba(r, g, b, a)`: then the default of globals.css applies. */
export function recipeColorStyle(color: unknown): CSSProperties | undefined {
  const m = typeof color === "string" ? RGBA.exec(color.trim()) : null;
  if (!m) return undefined;
  const [r, g, b, a] = m.slice(1).map(Number);
  if ([r, g, b].some((c) => c === undefined || c > 255)) return undefined;
  return { "--color-receta-panel": `rgba(${r}, ${g}, ${b}, ${a})` } as CSSProperties;
}

/** A published recipe by slug, or null. Memoized per request: metadata and page share one fetch. A PocketBase error
 *  other than "not found" is logged and also yields null (the visitor sees a 404 instead of a broken page). */
export const getRecipe = cache(async (slug: string): Promise<RecipeDetail | null> => {
  const pb = serverPb();
  try {
    return await pb
      .collection("recipes")
      .getFirstListItem<RecipeDetail>(pb.filter('slug = {:slug} && status = "published"', { slug }), {
        expand: "author,terms,terms.taxonomy",
      });
  } catch (err) {
    if (!(err instanceof ClientResponseError && err.status === 404))
      console.error("recipes: could not load", slug, err);
    return null;
  }
});

/** Published versions of the same recipe: the one it is a variant of and the ones that are variants of it. */
export async function getVariants(
  r: Pick<Recipe, "id" | "variant_of">,
  pb: PocketBase = serverPb(),
): Promise<RecipeCardData[]> {
  try {
    return await pb.collection("recipes").getFullList<RecipeCardData>({
      filter: pb.filter('status = "published" && (variant_of = {:id} || id = {:parent})', {
        id: r.id,
        parent: r.variant_of,
      }),
      sort: "-published_at",
      expand: "author,terms",
    });
  } catch (err) {
    console.error("recipes: could not list the variants of", r.id, err);
    return [];
  }
}

/** A card of "Recetas relacionadas", as `GET /api/sobremesa/recipes/{id}/related` sends it (docs/api.md). `label` is
 *  the recipe's dish type; its `color` ("#rrggbb" or "") paints the tag over the photo. */
export type RelatedRecipe = Pick<Recipe, "id" | "collectionId" | "title" | "slug" | "cover"> & {
  label: (Pick<Term, "key" | "name"> & { color: string }) | null;
};

export const RELATED_LIMIT = 5;

const isText = (v: unknown): v is string => typeof v === "string";

/** One item of the response, or null when it lacks what a card needs. A malformed label just drops the tag. */
function toRelated(v: unknown): RelatedRecipe | null {
  if (typeof v !== "object" || v === null) return null;
  const r = v as Record<string, unknown>;
  if (![r.id, r.collectionId, r.title, r.slug].every(isText) || !r.slug) return null;
  const l = r.label as Record<string, unknown> | null | undefined;
  const name = l && typeof l.name === "object" && l.name !== null ? (l.name as Term["name"]) : null;
  return {
    id: r.id as string,
    collectionId: r.collectionId as string,
    title: r.title as string,
    slug: r.slug as string,
    cover: isText(r.cover) ? r.cover : "",
    label: l && isText(l.key) && name ? { key: l.key, name, color: isText(l.color) ? l.color : "" } : null,
  };
}

/** Recipes like this one (content, region and occasion), at most RELATED_LIMIT. A server error or an unexpected
 *  response yields none: the band is left out and the page still renders. */
export async function getRelated(recipeId: string, pb: PocketBase = serverPb()): Promise<RelatedRecipe[]> {
  try {
    const body: unknown = await pb.send(`/api/sobremesa/recipes/${encodeURIComponent(recipeId)}/related`, {
      query: { limit: RELATED_LIMIT },
    });
    const items = (body as { items?: unknown } | null)?.items;
    if (!Array.isArray(items)) throw new Error("unexpected response (no items)");
    return items.flatMap((item) => toRelated(item) ?? []).slice(0, RELATED_LIMIT);
  } catch (err) {
    console.error("recipes: could not list the recipes related to", recipeId, err);
    return [];
  }
}
