"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { RecipeCardData } from "@/components/RecipeCard";
import { useLive } from "@/lib/live";
import { reviewRecipeQuery } from "../queries";
import { PrivateFields } from "./PrivateFields";
import { ReviewBar } from "./ReviewBar";
import { ReviewRecord } from "./ReviewRecord";

/** /plataforma/moderacion/recetas/[id]: the decision, the recipe as its public page will show it (`preview`, put
 *  together by the route from features/recetas) and the fields only editors see. Kept fresh while open. */
export function ReviewRecipe({
  id,
  preview,
}: {
  id: string;
  preview: (recipe: RecipeCardData) => React.ReactNode;
}) {
  const queryClient = useQueryClient();
  const query = useQuery(reviewRecipeQuery(id));
  useLive([{ collection: "recipes", topic: id }], () =>
    queryClient.invalidateQueries({ queryKey: reviewRecipeQuery(id).queryKey }),
  );
  return (
    <ReviewRecord query={query}>
      {(recipe) => (
        <article>
          <ReviewBar kind="recipes" record={recipe} />
          {preview(recipe)}
          <PrivateFields recipe={recipe} />
        </article>
      )}
    </ReviewRecord>
  );
}
