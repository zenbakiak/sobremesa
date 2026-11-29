"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Media } from "@sobremesa/shared";
import type { RecipeCardData } from "@/components/RecipeCard";
import { useLive } from "@/lib/live";
import { reviewRecipeQuery } from "../queries";
import { PrivateFields } from "./PrivateFields";
import { ReviewBar } from "./ReviewBar";
import { ReviewRecord } from "./ReviewRecord";

/** /plataforma/moderacion/recetas/[id]: the decision, the recipe as its public page will show it (`preview`, put
 *  together by the route from features/recetas, with the extra photos of its story) and what only editors see.
 *  Kept fresh while open (the recipe and its story photos). */
export function ReviewRecipe({
  id,
  preview,
}: {
  id: string;
  preview: (recipe: RecipeCardData, storyMedia: Media[]) => React.ReactNode;
}) {
  const queryClient = useQueryClient();
  const query = useQuery(reviewRecipeQuery(id));
  useLive(
    [
      { collection: "recipes", topic: id },
      { collection: "media", filter: `recipe = ${JSON.stringify(id)}` },
    ],
    () => queryClient.invalidateQueries({ queryKey: reviewRecipeQuery(id).queryKey }),
  );
  return (
    <ReviewRecord query={query}>
      {({ recipe, media }) => (
        <div>
          <ReviewBar kind="recipes" record={recipe} />
          {preview(recipe, media)}
          <PrivateFields recipe={recipe} />
        </div>
      )}
    </ReviewRecord>
  );
}
