import type PocketBase from "pocketbase";
import type { Recipe, Term, User } from "@sobremesa/shared";
import { serverPb } from "@/lib/pb";

/** A recipe as the cards show it: author and classification terms expanded. */
export type RecipeCardData = Recipe & { expand?: { author?: User; terms?: Term[] } };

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
