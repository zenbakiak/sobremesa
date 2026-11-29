"use client";

import { Controller, useFormContext, useWatch } from "react-hook-form";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { t } from "@/lib/i18n";
import { type RecipeValues, STORY_MAX, STORY_MIN } from "../schemas";
import { EditorField, QUESTION_CONTROL } from "./EditorField";
import { MarkdownField } from "./MarkdownField";
import { type FileOwner, PhotoField } from "./PhotoField";
import { StoryPhotosField } from "./StoryPhotosField";

const asIs = (text: string) => text;

/** Step 3: who shared the recipe (or that it is one's own), their story and the memory (Markdown, with titles and a preview) two optional photos and up to three more of the story (PRD-18). */
export function StepStory({ owner, editable }: { owner: FileOwner; editable: boolean }) {
  const form = useFormContext<RecipeValues>();
  const { errors } = form.formState;
  const own = useWatch({ control: form.control, name: "own_recipe" });

  return (
    <>
      {/* The checkbox under the field it empties. */}
      <div className="flex flex-col gap-4">
        <div>
          <EditorField
            id="recipe-shared_by"
            label={t("recipeForm.sharedBy")}
            error={errors.shared_by?.message}
          >
            {(a11y) => (
              <Input
                {...a11y}
                {...form.register("shared_by")}
                disabled={own}
                placeholder={t("recipeForm.placeholder")}
                className={`h-14 ${QUESTION_CONTROL}`}
              />
            )}
          </EditorField>
        </div>
        <Controller
          control={form.control}
          name="own_recipe"
          render={({ field }) => (
            <div className="flex items-center gap-3">
              <Checkbox
                id="recipe-own_recipe"
                ref={field.ref}
                checked={field.value}
                onCheckedChange={(on) => {
                  field.onChange(on === true);
                  if (on === true)
                    form.setValue("shared_by", "", { shouldDirty: true, shouldValidate: true });
                }}
                className="size-5 bg-background"
              />
              <Label htmlFor="recipe-own_recipe" className="font-cuenta text-base font-normal">
                {t("recipeForm.ownRecipe")}
              </Label>
            </div>
          )}
        />
      </div>
      <MarkdownField
        name="sharer_story"
        label={t("recipeForm.sharerStory")}
        preview={asIs}
        placeholder={t("recipeForm.placeholder")}
        min={STORY_MIN}
        max={STORY_MAX}
      />
      <MarkdownField
        name="memory"
        label={t("recipeForm.memory")}
        preview={asIs}
        placeholder={t("recipeForm.placeholder")}
        min={STORY_MIN}
        max={STORY_MAX}
      />
      <PhotoField
        name="manuscript_photo"
        label={t("recipeForm.manuscript")}
        hint={t("recipeForm.optionalPhotoHint")}
        owner={owner}
      />
      <PhotoField
        name="family_photo"
        label={t("recipeForm.family")}
        hint={t("recipeForm.optionalPhotoHint")}
        owner={owner}
      />
      <StoryPhotosField owner={owner} editable={editable} />
    </>
  );
}
