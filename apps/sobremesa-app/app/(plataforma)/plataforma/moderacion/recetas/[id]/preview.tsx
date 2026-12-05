"use client";

import { ReviewRecipe } from "@/features/plataforma/moderacion/components/ReviewRecipe";
import { RecipeContent } from "@/features/recetas/components/RecipeContent";

// The recipe is loaded in the browser with the editor's session, and the preview is the public page's own content
// (features/recetas), put together here, beside its route, so neither domain imports the other (ADR-0008). What
// only a published recipe has (memories, variants, related recipes) and its audio (hidden while in review) are left out.
export function ReviewRecipePreview({ id }: { id: string }) {
  return (
    <ReviewRecipe
      id={id}
      preview={(recipe, storyMedia) => <RecipeContent recipe={recipe} storyMedia={storyMedia} />}
    />
  );
}
