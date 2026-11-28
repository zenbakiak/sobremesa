"use client";

import { useEffect, useState } from "react";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { t } from "@/lib/i18n";
import { IMAGE_MAX_BYTES, IMAGE_TYPES, imageProblem, prepareImage } from "@/lib/images";

/** The slide's background photo: a preview (the stored thumb, or the file just picked) and a file input. The photo
 *  picked is made smaller (PRD-13, lib/images.ts) before it reaches the form, and refused only if it still weighs more
 *  than 2 MB; `onProblem` gets why it couldn't be used. */
export function BackgroundField({
  stored,
  error,
  onPick,
  onProblem,
}: {
  /** The thumb of the stored background, if the slide has one. */
  stored?: string;
  error?: string;
  onPick: (file: File) => void;
  onProblem: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [local, setLocal] = useState<string>();
  useEffect(
    () => () => {
      if (local) URL.revokeObjectURL(local);
    },
    [local],
  );
  const preview = local ?? stored;
  const describedBy = ["background-hint", error && "background-error"].filter(Boolean).join(" ");

  const pick = async (file: File | undefined) => {
    if (!file) return;
    const problem = imageProblem(file);
    if (problem) return onProblem(problem);
    setBusy(true);
    try {
      const small = await prepareImage(file);
      if (small.size > IMAGE_MAX_BYTES) return onProblem(t("heroSlides.imageTooBig"));
      setLocal(URL.createObjectURL(small));
      onPick(small);
    } catch (err) {
      console.error("hero slide: could not compress", err);
      onProblem(t("images.unreadable"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Field>
      <FieldLabel htmlFor="background" className="text-base">
        {t("heroSlides.image")}
      </FieldLabel>
      {preview && (
        // eslint-disable-next-line @next/next/no-img-element -- object URLs and PocketBase thumbs, not optimizable
        <img
          src={preview}
          alt={t("heroSlides.imagePreview")}
          className="aspect-video w-full max-w-md rounded-md object-cover"
        />
      )}
      <Input
        id="background"
        type="file"
        accept={IMAGE_TYPES.join(",")}
        disabled={busy}
        aria-busy={busy || undefined}
        aria-invalid={!!error}
        aria-describedby={describedBy}
        onChange={(e) => void pick(e.target.files?.[0])}
        className="h-11 text-base"
      />
      <FieldDescription id="background-hint">
        {t(busy ? "heroSlides.imageBusy" : "heroSlides.imageHint")}
      </FieldDescription>
      {error && <FieldError id="background-error">{error}</FieldError>}
    </Field>
  );
}
