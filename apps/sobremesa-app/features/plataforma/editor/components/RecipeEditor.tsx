"use client";

import { useQuery } from "@tanstack/react-query";
import { ClientResponseError } from "pocketbase";
import { t } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { editorRecipeQuery, editorTaxonomyQuery } from "../queries";
import { termOptions } from "../values";
import { RecipeForm } from "./RecipeForm";

/** /plataforma/recetas/new (no `id`) and /plataforma/recetas/[id]/editar: loads the recipe and the terms, then
 *  renders the stepper once with them. Rendered inside RequireSession. */
export function RecipeEditor({ id }: { id?: string }) {
  const session = useSession();
  const taxonomy = useQuery(editorTaxonomyQuery());
  const recipe = useQuery({ ...editorRecipeQuery(id ?? ""), enabled: !!id });

  if (recipe.isError) {
    const missing = recipe.error instanceof ClientResponseError && recipe.error.status === 404;
    return (
      <p role="alert" className="text-lg">
        {t(missing ? "recipeForm.notFound" : "recipeForm.loadError")}
      </p>
    );
  }
  // Not a cached copy: it may predate the last saves, and the form takes its values only once.
  if (!session || !taxonomy.data || (id && !recipe.isFetchedAfterMount)) {
    return (
      <p role="status" className="text-lg">
        {t("recipeForm.loading")}
      </p>
    );
  }
  return (
    <RecipeForm
      key={id ?? "new"}
      recipe={recipe.data ?? null}
      options={termOptions(taxonomy.data)}
      authorId={session.id}
    />
  );
}
