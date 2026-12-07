"use client";

import { useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { UseFormReturn } from "react-hook-form";
import type { Recipe } from "@sobremesa/shared";
import { RECIPES } from "../kinds";
import { ingredientCatalogQuery } from "./queries";
import { type RecipeValues, savable } from "./schemas";
import { useDraft } from "./useDraft";
import { otherTerms, patchFor, same, storedValues } from "./values";

/** useDraft for the recipe stepper: the ingredients are parsed with the catalog, and terms the stepper doesn't show
 *  are kept. `anyStatus`: an admin edits it in any status (PRD-25) without moving it, and saves by hand. */
export function useRecipeDraft(
  recipe: Recipe | null,
  authorId: string,
  form: UseFormReturn<RecipeValues>,
  anyStatus = false,
) {
  const queryClient = useQueryClient();
  const extraTerms = useRef(recipe ? otherTerms(recipe, form.getValues()) : []);
  return useDraft({
    kind: RECIPES,
    record: recipe,
    authorId,
    form,
    savable,
    same,
    anyStatus,
    // Not the form's defaults: a recipe stored with 0 servings shows 1, and that 1 has to be saved.
    stored: storedValues(recipe, form.getValues()),
    patch: (changed, values) =>
      patchFor(changed, values, {
        catalog: () => queryClient.fetchQuery(ingredientCatalogQuery()),
        otherTerms: extraTerms.current,
      }),
  });
}
