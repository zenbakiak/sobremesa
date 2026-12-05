// The terms of the pill row of /recetas and /buscar, ranked by their published recipes (term-pills.ts), cached
// (PRD-22). Server only: a 'use cache' function can't be part of the browser's bundle.
import { cacheLife, cacheTag } from "next/cache";
import type { Recipe } from "@sobremesa/shared";
import { publicLife, publicRead, tags } from "./cache";
import { serverPb } from "./pb";
import type { FilterTerm, TaxonomyData } from "./taxonomy";
import { popularTerms } from "./term-pills";

/** The terms with the most published recipes. A PocketBase error yields none (the row keeps "Todas" and "Otros");
 *  with the edge on it is thrown instead (publicRead). */
export async function getPopularTerms(taxonomy: TaxonomyData): Promise<FilterTerm[]> {
  const recipeTerms = await publicRead(
    cachedRecipeTerms,
    [],
    "recipes: could not count the terms of the recipes",
  );
  return popularTerms(recipeTerms, taxonomy);
}

/** The term ids of each published recipe. */
async function cachedRecipeTerms(): Promise<string[][]> {
  "use cache";
  cacheLife(publicLife);
  cacheTag(tags.recipes, tags.taxonomy);
  // ponytail: reads every published recipe (only its `terms`) on each cache miss. Fine for hundreds; at thousands,
  // count them in SQL behind a route of server/ (GROUP BY over json_each(terms)) and read only the top terms.
  const items = await serverPb()
    .collection("recipes")
    .getFullList<Pick<Recipe, "terms">>({ filter: 'status = "published"', fields: "terms" });
  return items.map((r) => r.terms ?? []);
}
