"use client";

import { useContext, useEffect, useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { ImageUpIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { IMAGE_MAX_BYTES, IMAGE_TYPES, imageProblem, prepareImage } from "@/lib/images";
import { fileUrl } from "@/lib/pb";
import { cn } from "@/lib/utils";
import type { Photo } from "../schemas";
import { EditorField, FieldLookContext } from "./EditorField";

type PhotoName = "cover" | "manuscript_photo" | "family_photo";

/** Where the stored photos of the recipe live (absent for a recipe not created yet). */
export type FileOwner = { collectionId: string; id: string } | undefined;

/** The URL to show a photo: an object URL for a new file (made when it is picked, released when it is replaced or
 *  the field goes away), the thumb of a stored one. */
function usePreview(photo: Photo, owner: FileOwner) {
  const [local, setLocal] = useState<{ file: File; url: string }>();
  useEffect(() => () => local && URL.revokeObjectURL(local.url), [local]);
  const show = (file: File) => setLocal({ file, url: URL.createObjectURL(file) });
  if (typeof photo !== "string") return { url: local?.file === photo ? local.url : undefined, show };
  return { url: photo && owner ? fileUrl(owner, photo, "600x400") : undefined, show };
}

/** A drop zone (or file picker) for one photo: checks its type, makes it smaller and puts it in the form, where
 *  autosave uploads it; refused only if it still weighs more than 2 MB. "Quitar" empties the field. */
export function PhotoField({
  name,
  label,
  hint,
  owner,
}: {
  name: PhotoName;
  label: string;
  hint: string;
  owner: FileOwner;
}) {
  const form = useFormContext();
  const photo: Photo = useWatch({ control: form.control, name }) ?? "";
  const error = form.formState.errors[name]?.message as string | undefined;
  const preview = usePreview(photo, owner);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const id = `recipe-${name}`;
  const question = useContext(FieldLookContext) === "pregunta";

  const pick = async (file: File | undefined) => {
    if (!file) return;
    const problem = imageProblem(file);
    if (problem) return form.setError(name, { type: "file", message: problem });
    setBusy(true);
    try {
      const small = await prepareImage(file);
      if (small.size > IMAGE_MAX_BYTES)
        return form.setError(name, { type: "file", message: t("recipeForm.photoTooBig") });
      preview.show(small);
      form.setValue(name, small, { shouldDirty: true, shouldValidate: true });
    } catch (err) {
      console.error("photo: could not compress", err);
      form.setError(name, { type: "file", message: t("images.unreadable") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <EditorField id={id} label={label} hint={hint} error={error}>
      {(a11y) => (
        <div
          aria-busy={busy || undefined}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            void pick(e.dataTransfer.files[0]);
          }}
          className={cn(
            "relative flex flex-col items-center gap-3 rounded-lg border-2 border-dashed border-input bg-background p-5 text-center",
            "focus-within:border-ring",
            question && "rounded-xl bg-transparent font-cuenta",
            over && "border-ring bg-muted",
          )}
        >
          {preview.url ? (
            // eslint-disable-next-line @next/next/no-img-element -- object URLs and PocketBase thumbs, not optimizable
            <img
              src={preview.url}
              alt={t("recipeForm.photoPreview", { label })}
              className="max-h-60 rounded-md object-contain"
            />
          ) : (
            <ImageUpIcon aria-hidden className="size-10 text-muted-foreground" />
          )}
          <p className="text-base text-muted-foreground">
            {busy ? t("recipeForm.photoBusy") : t("recipeForm.photoDrop")}
          </p>
          <input
            {...a11y}
            type="file"
            accept={IMAGE_TYPES.join(",")}
            disabled={busy || undefined}
            onChange={(e) => {
              void pick(e.target.files?.[0]);
              e.target.value = "";
            }}
            className="peer sr-only"
          />
          {/* The browser's own button speaks the browser's language: a second label opens the same picker. It looks
              disabled with the input (read-only form, a photo being prepared). */}
          <Button
            asChild
            variant="secondary"
            className="cursor-pointer text-base peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring peer-disabled:pointer-events-none peer-disabled:opacity-50"
          >
            <label htmlFor={id}>{t("recipeForm.photoPick")}</label>
          </Button>
          {photo !== "" && (
            <Button
              type="button"
              variant="outline"
              onClick={() => form.setValue(name, "", { shouldDirty: true, shouldValidate: true })}
            >
              {t("recipeForm.photoRemove")}
            </Button>
          )}
        </div>
      )}
    </EditorField>
  );
}
