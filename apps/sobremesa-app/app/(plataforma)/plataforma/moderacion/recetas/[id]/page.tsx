"use client";

import { use } from "react";
import { ReviewRecipe } from "@/features/plataforma/moderacion/components/ReviewRecipe";
import { NutritionTable } from "@/features/recetas/components/NutritionTable";
import { RecipeBody } from "@/features/recetas/components/RecipeBody";
import { RecipeGallery } from "@/features/recetas/components/RecipeGallery";
import { RecipeHeader } from "@/features/recetas/components/RecipeHeader";

// A client page: the recipe is loaded in the browser with the editor's session, and the preview is the public
// page's own pieces (features/recetas), put together here so neither domain imports the other (ADR-0008).
export default function ReviewRecipePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <ReviewRecipe
      id={id}
      preview={(recipe) => (
        <>
          <RecipeHeader recipe={recipe} />
          <div className="receta-fondo">
            <div className="mx-auto flex w-full max-w-contenido flex-col gap-14 px-5 pt-12 pb-20 md:px-7.5">
              <RecipeBody recipe={recipe} />
              <NutritionTable facts={recipe.nutrition} manual={recipe.nutrition_manual} />
              <RecipeGallery recipe={recipe} />
            </div>
          </div>
        </>
      )}
    />
  );
}
