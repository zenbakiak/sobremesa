"use client";

import { usePathname } from "next/navigation";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import type { Recipe } from "@sobremesa/shared";
import { ClientResponseError } from "pocketbase";
import { t } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { editorRecipeQuery, editorTaxonomyQuery } from "../queries";
import { termOptions } from "../values";
import { RecipeForm } from "./RecipeForm";
import { RecipeHeader } from "./RecipeHeader";

/** /plataforma/recetas/new (no `id`) and /plataforma/recetas/[id]/editar: the header, then the stepper, rendered once
 *  with the recipe and the terms. Creating the draft moves /new to /editar without remounting: the header follows the
 *  URL. Rendered inside RequireSession. */
export function RecipeEditor({ id }: { id?: string }) {
  const pathname = usePathname();
  const editing = id !== undefined || !!pathname?.endsWith("/editar");
  const recipe = useQuery({ ...editorRecipeQuery(id ?? ""), enabled: !!id });
  return (
    <>
      <RecipeHeader editing={editing} title={recipe.data?.title} />
      <div className="mx-auto w-full max-w-contenido px-5 pt-10 pb-20 md:px-16">
        <EditorBody id={id} recipe={recipe} />
      </div>
    </>
  );
}

function EditorBody({ id, recipe }: { id?: string; recipe: UseQueryResult<Recipe> }) {
  const session = useSession();
  const taxonomy = useQuery(editorTaxonomyQuery());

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
