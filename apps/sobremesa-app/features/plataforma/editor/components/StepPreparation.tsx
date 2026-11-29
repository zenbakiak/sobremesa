import { t } from "@/lib/i18n";
import { ingredientsMarkdown } from "../ingredients";
import { MarkdownField } from "./MarkdownField";
import { type FileOwner, PhotoField } from "./PhotoField";

const asIs = (text: string) => text;

/** Step 2: ingredients and steps (textareas with titles and a preview) and the photo of the finished dish. */
export function StepPreparation({ owner }: { owner: FileOwner }) {
  return (
    <>
      <MarkdownField
        name="ingredients_text"
        label={t("recipeForm.ingredients")}
        hint={t("recipeForm.ingredientsHint")}
        preview={ingredientsMarkdown}
        placeholder={t("recipeForm.placeholder")}
      />
      <MarkdownField
        name="instructions"
        label={t("recipeForm.instructions")}
        hint={t("recipeForm.instructionsHint")}
        preview={asIs}
        placeholder={t("recipeForm.placeholder")}
      />
      <PhotoField name="cover" label={t("recipeForm.cover")} hint={t("recipeForm.coverHint")} owner={owner} />
    </>
  );
}
