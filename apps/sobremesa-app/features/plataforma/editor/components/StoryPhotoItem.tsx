"use client";

import type { Media } from "@sobremesa/shared";
import { ArrowDownIcon, ArrowUpIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { t } from "@/lib/i18n";
import { fileUrl } from "@/lib/pb";
import { EditorField, FieldLookContext } from "./EditorField";

/** One stored photo of the story: its thumb, buttons to move it or take it out, and its description (its text for who
 *  can't see it), saved when the field is left. */
export function StoryPhotoItem({
  photo,
  index,
  count,
  onMove,
  onRemove,
  onDescribe,
}: {
  photo: Media;
  index: number;
  count: number;
  onMove: (to: number) => void;
  onRemove: () => void;
  onDescribe: (description: string) => void;
}) {
  const n = index + 1;
  return (
    <li className="flex flex-col gap-4 rounded-xl border border-input p-4 sm:flex-row">
      <div className="flex shrink-0 flex-row items-start gap-3 sm:flex-col">
        {/* eslint-disable-next-line @next/next/no-img-element -- a PocketBase thumb, not optimizable */}
        <img
          src={fileUrl(photo, photo.file, "600x400")}
          alt={t("recipeForm.storyPhoto", { n })}
          className="size-28 rounded-md bg-muted object-cover"
        />
        <div className="flex gap-2" role="group" aria-label={t("recipeForm.storyPhoto", { n })}>
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={index === 0}
            aria-label={t("recipeForm.storyPhotoUp", { n })}
            onClick={() => onMove(index - 1)}
          >
            <ArrowUpIcon aria-hidden />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={index === count - 1}
            aria-label={t("recipeForm.storyPhotoDown", { n })}
            onClick={() => onMove(index + 1)}
          >
            <ArrowDownIcon aria-hidden />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={t("recipeForm.storyPhotoRemove", { n })}
            onClick={onRemove}
          >
            <XIcon aria-hidden />
          </Button>
        </div>
      </div>
      {/* A field of the photo, not a question of the form: the small label. */}
      <FieldLookContext value="cuenta">
        <div className="min-w-0 flex-1">
          <EditorField
            id={`recipe-story-photo-${photo.id}`}
            label={t("recipeForm.storyPhotoDescription", { n })}
            hint={t("recipeForm.storyPhotoDescriptionHint")}
          >
            {(a11y) => (
              <Input
                {...a11y}
                defaultValue={photo.description}
                maxLength={2000}
                onBlur={(e) => {
                  const value = e.target.value.trim();
                  if (value !== photo.description) onDescribe(value);
                }}
                className="h-12 rounded-xl bg-transparent font-cuenta text-base md:text-base"
              />
            )}
          </EditorField>
        </div>
      </FieldLookContext>
    </li>
  );
}
