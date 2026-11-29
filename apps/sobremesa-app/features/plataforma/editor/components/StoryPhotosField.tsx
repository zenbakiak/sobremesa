"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { t } from "@/lib/i18n";
import { IMAGE_MAX_BYTES, IMAGE_TYPES, imageProblem, prepareImage } from "@/lib/images";
import { DropZone } from "../../pegar/components/DropZone";
import {
  addStoryPhoto,
  removeStoryPhoto,
  STORY_PHOTOS_MAX,
  storyPhotosQuery,
  updateStoryPhoto,
} from "../queries";
import { fieldErrors } from "../review-errors";
import { AUTOSAVE_TOAST } from "../useAutosave";
import type { FileOwner } from "./PhotoField";
import { StoryPhotoItem } from "./StoryPhotoItem";

const ID = "recipe-story_photos";

/** Why the server refused a change: its messages for the fields, else its message. */
function reason(err: unknown) {
  const { fields, message } = fieldErrors(err, (name) => name);
  return Object.values(fields).join(" ") || message;
}

/** "Más fotos de la historia (hasta 3)" (PRD-18): the extra photos of the story, stored as `media` of the recipe as
 *  soon as they are picked (each made smaller first, like the other photos), then listed in order with buttons to move
 *  or take them out and a description each. Needs the stored draft (`owner`); read-only unless `editable`. */
export function StoryPhotosField({ owner, editable }: { owner: FileOwner; editable: boolean }) {
  const queryClient = useQueryClient();
  const query = storyPhotosQuery(owner?.id ?? "");
  const stored = useQuery({ ...query, enabled: !!owner });
  const photos = stored.data ?? [];
  const [busy, setBusy] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const room = STORY_PHOTOS_MAX - photos.length;

  /** Runs the changes, then shows the result and reads the photos again. */
  const change = async (work: () => Promise<string[]>) => {
    setBusy(true);
    const found = await work();
    setBusy(false);
    setProblems(found);
    // A read still on its way predates these changes: dropped, not reused by the invalidation.
    await queryClient.cancelQueries({ queryKey: query.queryKey });
    await queryClient.invalidateQueries({ queryKey: query.queryKey });
    if (!found.length) toast.success(t("recipeForm.saved"), { id: AUTOSAVE_TOAST, description: undefined });
  };

  const add = (files: File[]) => {
    if (!owner || !editable || !stored.isSuccess) return;
    return change(async () => {
      const found = files.length > room ? [t("recipeForm.storyPhotosTooMany", { n: STORY_PHOTOS_MAX })] : [];
      let sort = Math.max(-1, ...photos.map((p) => p.sort)) + 1;
      for (const file of files.slice(0, Math.max(0, room))) {
        const problem = imageProblem(file);
        if (problem) {
          found.push(`${file.name}: ${problem}`);
          continue;
        }
        let small: File;
        try {
          small = await prepareImage(file);
        } catch (err) {
          console.error("story photos: could not compress", err);
          found.push(t("recipeForm.storyPhotoUnreadable", { name: file.name }));
          continue;
        }
        if (small.size > IMAGE_MAX_BYTES) {
          found.push(t("recipeForm.storyPhotoTooBig", { name: file.name }));
          continue;
        }
        try {
          await addStoryPhoto(owner.id, small, sort++);
        } catch (err) {
          console.error("story photos: could not add", file.name, err);
          found.push(t("recipeForm.storyPhotoError", { reason: reason(err) }));
        }
      }
      return found;
    });
  };

  /** Saves one change of a stored photo; a refusal is told under the field. */
  const save = (work: () => Promise<unknown>) =>
    change(async () => {
      try {
        await work();
        return [];
      } catch (err) {
        console.error("story photos: could not save", err);
        return [t("recipeForm.storyPhotoError", { reason: reason(err) })];
      }
    });

  /** Puts photo `from` at `to` and numbers them all again, saving only those whose place changed. */
  const move = (from: number, to: number) => {
    const order = [...photos];
    order.splice(to, 0, ...order.splice(from, 1));
    return save(() =>
      Promise.all(order.flatMap((p, i) => (p.sort === i ? [] : [updateStoryPhoto(p.id, { sort: i })]))),
    );
  };

  const help = !owner
    ? t("recipeForm.storyPhotosNoRecipe")
    : room <= 0
      ? t("recipeForm.storyPhotosFull")
      : t("recipeForm.storyPhotosHelp");

  return (
    <div className="flex flex-col gap-4">
      <label htmlFor={ID} className="mb-2 font-serif text-2xl leading-tight text-cafe md:text-3xl">
        {t("recipeForm.storyPhotos")}
      </label>
      <DropZone
        id={ID}
        text={t(busy ? "recipeForm.storyPhotosBusy" : "recipeForm.storyPhotosDrop")}
        pick={t("recipeForm.storyPhotosPick")}
        help={help}
        accept={IMAGE_TYPES}
        multiple
        disabled={busy || !stored.isSuccess || !editable || room <= 0}
        invalid={problems.length > 0}
        describedBy={[`${ID}-help`, problems.length > 0 && `${ID}-error`].filter(Boolean).join(" ")}
        onFiles={(files) => void add(files)}
      />
      {problems.length > 0 && (
        <div id={`${ID}-error`} role="alert" className="flex flex-col gap-1 text-sm text-destructive">
          {problems.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      )}
      {photos.length > 0 && (
        <ol aria-label={t("recipeForm.storyPhotoList")} className="flex flex-col gap-3">
          {photos.map((photo, i) => (
            <StoryPhotoItem
              key={photo.id}
              photo={photo}
              index={i}
              count={photos.length}
              onMove={(to) => void move(i, to)}
              onRemove={() => void save(() => removeStoryPhoto(photo.id))}
              onDescribe={(description) => void save(() => updateStoryPhoto(photo.id, { description }))}
            />
          ))}
        </ol>
      )}
    </div>
  );
}
