"use client";

import { useFormContext, useWatch } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { t } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site-config";
import type { RecipeValues } from "../schemas";
import { EditorField, QUESTION_CONTROL } from "./EditorField";

/** The recipe's address, only in an admin's drawer (PRD-25): changing it moves the public page and old links stop
 *  working, so the hint says so and shows where it will be. */
export function SlugField() {
  const form = useFormContext<RecipeValues>();
  const slug = useWatch({ control: form.control, name: "slug" });
  const hint = slug
    ? `${t("recipeForm.slugHint")} ${t("recipeForm.slugUrl", { url: `${SITE_URL}/recetas/${slug}` })}`
    : t("recipeForm.slugHint");
  return (
    <EditorField
      id="recipe-slug"
      label={t("recipeForm.slug")}
      hint={hint}
      error={form.formState.errors.slug?.message}
    >
      {(a11y) => (
        <Input
          {...a11y}
          {...form.register("slug")}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className={`h-14 ${QUESTION_CONTROL}`}
        />
      )}
    </EditorField>
  );
}
