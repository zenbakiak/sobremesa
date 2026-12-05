import type PocketBase from "pocketbase";
import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import type { Ingredient, Recipe, SearchPage } from "@sobremesa/shared";
import type { RecipeCardData } from "@/components/RecipeCard";
import { cacheMode } from "@/lib/cache";
import { label } from "@/lib/i18n";
import { pb, serverPb } from "@/lib/pb";
import type { SearchState } from "./params";

export const SEARCH_PER_PAGE = 24;

export type SearchResult = { items: RecipeCardData[]; page: number; hasMore: boolean };

/** Query of GET /api/sobremesa/search. The server reads `terms` and `ingredients` as one comma-separated value. */
export function searchApiQuery(s: SearchState) {
  const query: Record<string, string | number> = { page: s.page, perPage: SEARCH_PER_PAGE };
  if (s.q) query.q = s.q;
  if (s.refs.length) query.terms = s.refs.join(",");
  if (s.ingredients.length) query.ingredients = s.ingredients.join(",");
  if (s.difficulty) query.difficulty = s.difficulty;
  return query;
}

/** Checks the shape of the search response at the border; anything else is an error, not an empty page. */
export function toSearchResult(res: unknown): SearchResult {
  const body = res as Partial<SearchPage> | null;
  if (
    !body ||
    !Array.isArray(body.items) ||
    typeof body.page !== "number" ||
    typeof body.hasMore !== "boolean"
  )
    throw new Error("search: unexpected response from /api/sobremesa/search");
  return { items: body.items as RecipeCardData[], page: body.page, hasMore: body.hasMore };
}

/** One page of results, or null when the API fails (the page says so and keeps working). */
export async function searchRecipes(
  s: SearchState,
  client: PocketBase = serverPb(),
): Promise<SearchResult | null> {
  try {
    return toSearchResult(await client.send("/api/sobremesa/search", { query: searchApiQuery(s) }));
  } catch (err) {
    if (cacheMode(process.env).edge) throw err; // a 5xx the edge won't keep (lib/cache.ts publicRead)
    console.error("search: could not search recipes", err);
    return null;
  }
}

export type IngredientOption = { key: string; name: string };

/** The ingredient catalog for the filter, by name. A PocketBase error yields no options (no ingredient filter). */
export async function getIngredientOptions(client: PocketBase = serverPb()): Promise<IngredientOption[]> {
  try {
    const items = await client
      .collection("ingredients")
      .getFullList<Pick<Ingredient, "key" | "name">>({ fields: "key,name" });
    return items
      .map((ing) => ({ key: ing.key, name: label(ing.name) }))
      .sort((a, b) => a.name.localeCompare(b.name, "es"));
  } catch (err) {
    if (cacheMode(process.env).edge) throw err; // a 5xx the edge won't keep (lib/cache.ts publicRead)
    console.error("search: could not load the ingredients", err);
    return [];
  }
}

export const SUGGESTIONS_LIMIT = 5;

export type Suggestion = Pick<Recipe, "id" | "slug" | "title">;

/** Published recipes whose title contains `q` (the newest ones when `q` is empty), for the search panel.
 *  `pb.filter` escapes the text so it can't change the filter. */
export const suggestionsQuery = (q: string) =>
  queryOptions({
    queryKey: ["recipes", "suggestions", q],
    queryFn: () => {
      const client = pb();
      const filter = q
        ? client.filter('status = "published" && title ~ {:q}', { q })
        : 'status = "published"';
      return client
        .collection("recipes")
        .getList<Suggestion>(1, SUGGESTIONS_LIMIT, {
          filter,
          sort: "-published_at",
          fields: "id,slug,title",
          requestKey: null,
        })
        .then((res) => res.items);
    },
    placeholderData: keepPreviousData,
  });
