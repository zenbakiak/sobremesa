import { queryOptions } from "@tanstack/react-query";
import type { RecipeCardData } from "@/components/RecipeCard";
import { pb } from "@/lib/pb";

export const HOME_RECIPES_LIMIT = 10;

/** The home carousel: published recipes at random, read in the browser so the home page can stay at the edge
 *  (lib/cache.ts) and still show others on every visit. Drawn once per visit: never refetched while shown (the cards
 *  would reshuffle under the visitor's eyes) and dropped when the home unmounts, so the next visit draws anew.
 *  The API rules already hide drafts from anonymous visitors; the filter keeps a signed-in author's own drafts off
 *  too. A failure is logged and yields no recipes (the section shows its empty state). */
export const homeRecipesQuery = () =>
  queryOptions({
    queryKey: ["recipes", "home"],
    queryFn: async (): Promise<RecipeCardData[]> => {
      try {
        const res = await pb().collection("recipes").getList<RecipeCardData>(1, HOME_RECIPES_LIMIT, {
          filter: 'status = "published"',
          sort: "@random",
          expand: "author,terms,terms.taxonomy",
          skipTotal: true,
          requestKey: null,
        });
        return res.items;
      } catch (err) {
        console.error("home: could not list the recipes", err);
        return [];
      }
    },
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
