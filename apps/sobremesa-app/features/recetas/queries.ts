import { cacheLife, cacheTag } from "next/cache";
import { cache } from "react";
import { ClientResponseError } from "pocketbase";
import type { Media, Recipe, Term } from "@sobremesa/shared";
import type { RecipeCardData } from "@/components/RecipeCard";
import { authorTags, publicLife, publicRead, tags } from "@/lib/cache";
import { serverPb } from "@/lib/pb";

export const LATEST_RECIPES_LIMIT = 7;

/** List options for the newest published recipes. The API rules already hide drafts from anonymous visitors;
 *  the filter keeps a signed-in author's own drafts off the home page too. */
export function latestRecipesQuery() {
  return {
    page: 1,
    perPage: LATEST_RECIPES_LIMIT,
    options: { filter: 'status = "published"', sort: "-published_at", expand: "author,terms,terms.taxonomy" },
  };
}

/** Newest published recipes for server components. A PocketBase error yields an empty list (the section shows its
 *  empty state) instead of breaking the page. With the edge on it is thrown instead (lib/cache.ts publicRead). */
export async function getLatestRecipes(): Promise<RecipeCardData[]> {
  const { page, perPage, options } = latestRecipesQuery();
  return publicRead(
    async () => (await cachedRecipes(page, perPage, options)).items,
    [],
    "home: could not list the latest recipes",
  );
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
    options: {
      filter: publishedWithTerms(termIds),
      sort: "-published_at,-created",
      expand: "author,terms,terms.taxonomy",
    },
  };
}

export type RecipePage = { items: RecipeCardData[]; page: number; totalPages: number; totalItems: number };

/** One page of published recipes. A PocketBase error yields an empty page (the list shows its empty state).
 * With the edge on it is thrown instead (lib/cache.ts publicRead). */
export async function getRecipeList(params: { page: number; termIds: string[] }): Promise<RecipePage> {
  const { page, perPage, options } = recipeListQuery(params);
  return publicRead(
    async () => {
      const res = await cachedRecipes(page, perPage, options);
      return { items: res.items, page: res.page, totalPages: res.totalPages, totalItems: res.totalItems };
    },
    { items: [], page, totalPages: 0, totalItems: 0 },
    "recipes: could not list recipes",
  );
}

/** A recipe as its page shows it: the card's data (its `color` included), with each term's taxonomy expanded too (for
 *  links, JSON-LD and the postcard's region). `memory` is public since PRD-10: the postcard shows it, so the fetch
 *  below must keep every field. */
export type RecipeDetail = RecipeCardData;

/** A published recipe by slug, or null. Memoized per request: metadata and page share one fetch. A PocketBase error
 *  other than "not found" is logged and also yields null (the visitor sees a 404 instead of a broken page); with the
 *  edge on it is thrown instead, so the edge never keeps that 404 (lib/cache.ts publicRead). */
export const getRecipe = cache((slug: string) =>
  publicRead(() => cachedRecipe(slug), null, "recipes: could not load", slug),
);

/** Published versions of the same recipe: the one it is a variant of and the ones that are variants of it.
 *  None if PocketBase fails. With the edge on it is thrown instead (lib/cache.ts publicRead). */
export async function getVariants(r: Pick<Recipe, "id" | "variant_of">): Promise<RecipeCardData[]> {
  return publicRead(
    () => cachedVariants(r.id, r.variant_of),
    [],
    "recipes: could not list the variants of",
    r.id,
  );
}

/** The extra photos of a recipe's story (PRD-18), in their order. None if PocketBase fails: the story shows the rest.
 * With the edge on it is thrown instead (lib/cache.ts publicRead). */
export async function getStoryMedia(recipeId: string): Promise<Media[]> {
  return publicRead(
    () => cachedStoryMedia(recipeId),
    [],
    "recipes: could not list the story photos of",
    recipeId,
  );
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
 *  response yields none: the band is left out and the page still renders. With the edge on it is thrown instead (lib/cache.ts publicRead). */
export async function getRelated(recipeId: string): Promise<RelatedRecipe[]> {
  return publicRead(
    async () => {
      const body = await cachedRelated(recipeId);
      const items = (body as { items?: unknown } | null)?.items;
      if (!Array.isArray(items)) throw new Error("unexpected response (no items)");
      return items.flatMap((item) => toRelated(item) ?? []).slice(0, RELATED_LIMIT);
    },
    [],
    "recipes: could not list the recipes related to",
    recipeId,
  );
}

// The reads above, kept in the cache (PRD-22) with the tags whose saves change them. They throw on a PocketBase
// error, which Next never keeps; the functions above degrade or rethrow it (publicRead).

async function cachedRecipes(
  page: number,
  perPage: number,
  options: { filter: string; sort: string; expand: string },
) {
  "use cache";
  cacheLife(publicLife);
  const res = await serverPb().collection("recipes").getList<RecipeCardData>(page, perPage, options);
  cacheTag(tags.recipes, tags.taxonomy, ...authorTags(res.items));
  return res;
}

/** null (not published, or no such slug) is kept too: `recipes` is invalidated when it gets published. */
async function cachedRecipe(slug: string): Promise<RecipeDetail | null> {
  "use cache";
  cacheLife(publicLife);
  cacheTag(tags.recipes, tags.taxonomy);
  const pb = serverPb();
  try {
    const recipe = await pb
      .collection("recipes")
      .getFirstListItem<RecipeDetail>(pb.filter('slug = {:slug} && status = "published"', { slug }), {
        expand: "author,terms,terms.taxonomy",
      });
    cacheTag(tags.recipe(recipe.id), ...authorTags([recipe]));
    return recipe;
  } catch (err) {
    if (err instanceof ClientResponseError && err.status === 404) return null;
    throw err;
  }
}

async function cachedVariants(id: string, parent: string) {
  "use cache";
  cacheLife(publicLife);
  const pb = serverPb();
  const items = await pb.collection("recipes").getFullList<RecipeCardData>({
    filter: pb.filter('status = "published" && (variant_of = {:id} || id = {:parent})', { id, parent }),
    sort: "-published_at",
    expand: "author,terms,terms.taxonomy",
  });
  cacheTag(tags.recipes, tags.taxonomy, ...authorTags(items));
  return items;
}

async function cachedStoryMedia(recipeId: string) {
  "use cache";
  cacheLife(publicLife);
  cacheTag(tags.media, tags.recipe(recipeId));
  const pb = serverPb();
  return pb.collection("media").getFullList<Media>({
    filter: pb.filter("recipe = {:id}", { id: recipeId }),
    sort: "sort,created",
  });
}

async function cachedRelated(recipeId: string): Promise<unknown> {
  "use cache";
  cacheLife(publicLife);
  cacheTag(tags.recipes, tags.taxonomy);
  return serverPb().send(`/api/sobremesa/recipes/${encodeURIComponent(recipeId)}/related`, {
    query: { limit: RELATED_LIMIT },
  });
}
