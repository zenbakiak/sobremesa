"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { RecipeForm } from "@/features/plataforma/editor/components/RecipeForm";
import { editorRecipeQuery, editorTaxonomyQuery } from "@/features/plataforma/editor/queries";
import { termOptions } from "@/features/plataforma/editor/values";
import { t } from "@/lib/i18n";
import type { AdminRecipe } from "../queries";
import { AdminDrawer } from "./AdminDrawer";
import { recipeName } from "./recipe-columns";

const STATS = ["impressions", "views", "likes", "saves", "memories"] as const;

/** A recipe in the admin's drawer (PRD-25): its status, its stats and links to its public page and its editor, then
 *  the editor's own form in one column, without steps and with the slug, editable in any status («Guardar» keeps the
 *  status). The form is filled once from a fresh copy; a remote change shows the editor's notice to reload instead
 *  of overwriting what was typed. */
export function RecipeDrawer({
  recipe,
  onClose,
  dirty,
  onDirtyChange,
}: {
  recipe: AdminRecipe | null;
  onClose: () => void;
  /** The form has unsaved changes: closing asks before dropping them. */
  dirty: boolean;
  onDirtyChange: (dirty: boolean) => void;
}) {
  return (
    <AdminDrawer
      open={!!recipe}
      onClose={onClose}
      title={recipe ? recipeName(recipe) : ""}
      description={t("admin.recipe.drawerDescription")}
      confirmClose={dirty}
    >
      {recipe && (
        <div className="flex flex-col gap-8">
          <div className="flex flex-wrap items-center gap-3">
            <Badge variant="secondary">{t(`recipeStatus.${recipe.status}`)}</Badge>
            {recipe.status === "published" && recipe.slug && (
              <Link
                href={`/recetas/${recipe.slug}`}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                {t("admin.recipe.public")}
              </Link>
            )}
            <Link
              href={`/plataforma/recetas/${recipe.id}/editar`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              {t("admin.recipe.editor")}
            </Link>
          </div>
          <dl aria-label={t("admin.recipe.stats")} className="grid grid-cols-3 gap-4 sm:grid-cols-5">
            {STATS.map((k) => (
              <div key={k} className="flex flex-col">
                <dt className="text-sm text-muted-foreground">{t(`admin.col.${k}`)}</dt>
                <dd className="text-xl font-semibold">{recipe[k].toLocaleString("es-MX")}</dd>
              </div>
            ))}
          </dl>
          <RecipeEditing id={recipe.id} onDirtyChange={onDirtyChange} />
        </div>
      )}
    </AdminDrawer>
  );
}

function RecipeEditing({ id, onDirtyChange }: { id: string; onDirtyChange: (dirty: boolean) => void }) {
  const recipe = useQuery(editorRecipeQuery(id));
  const taxonomy = useQuery(editorTaxonomyQuery());
  if (recipe.isError)
    return (
      <p role="alert" className="text-lg">
        {t("recipeForm.loadError")}
      </p>
    );
  // Not a cached copy: the form takes its values only once (as in RecipeEditor).
  if (!recipe.data || !taxonomy.data || !recipe.isFetchedAfterMount)
    return (
      <p role="status" className="text-lg">
        {t("recipeForm.loading")}
      </p>
    );
  return (
    <RecipeForm
      key={id}
      recipe={recipe.data}
      options={termOptions(taxonomy.data)}
      authorId={recipe.data.author}
      anyStatus
      onDirtyChange={onDirtyChange}
    />
  );
}
