"use client";

import { useEffect, useRef } from "react";
import { useFormContext } from "react-hook-form";
import { ArrowDownIcon, ArrowUpIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { t } from "@/lib/i18n";
import { fileUrl } from "@/lib/pb";
import { EditorField } from "../../editor/components/EditorField";
import type { PasteFile, PasteValues } from "../schema";
import { inputClass } from "./TextFields";

/** The thumb of `f`: PocketBase's for a stored file; for a new one, an object URL put on the image (and released when
 *  the file or the image goes away). */
function Thumb({ f }: { f: PasteFile }) {
  const img = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (!f.file || !img.current) return;
    const url = URL.createObjectURL(f.file);
    img.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [f.file]);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- object URLs and PocketBase thumbs, not optimizable
    <img
      ref={img}
      src={f.stored ? fileUrl(f.stored, f.stored.file, "600x400") : undefined}
      alt=""
      className="size-28 rounded-md bg-muted object-cover"
    />
  );
}

/** One image of a photo or illustration set: its thumb, caption (in handwriting, like on the card) and description
 *  for who can't see it, and buttons to move it or take it out. */
export function ImageItem({
  item,
  index,
  count,
  onMove,
  onRemove,
}: {
  item: PasteFile;
  index: number;
  count: number;
  onMove: (to: number) => void;
  onRemove: () => void;
}) {
  const form = useFormContext<PasteValues>();
  const errors = form.formState.errors.images?.[index];
  const n = index + 1;
  const id = `pegar-image-${item.key}`;

  return (
    <li className="flex flex-col gap-4 rounded-lg border bg-background p-4 sm:flex-row">
      <div className="flex shrink-0 flex-row items-start gap-3 sm:flex-col">
        <Thumb f={item} />
        <div className="flex gap-2" role="group" aria-label={t("pegarRecuerdo.image", { n })}>
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={index === 0}
            aria-label={t("pegarRecuerdo.moveUp", { n })}
            onClick={() => onMove(index - 1)}
          >
            <ArrowUpIcon aria-hidden />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={index === count - 1}
            aria-label={t("pegarRecuerdo.moveDown", { n })}
            onClick={() => onMove(index + 1)}
          >
            <ArrowDownIcon aria-hidden />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={t("pegarRecuerdo.removeImage", { n })}
            onClick={onRemove}
          >
            <XIcon aria-hidden />
          </Button>
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <p className="font-medium">{t("pegarRecuerdo.image", { n })}</p>
        {errors?.file?.message && (
          <p role="alert" className="text-base text-destructive">
            {errors.file.message}
          </p>
        )}
        <EditorField id={`${id}-caption`} label={t("pegarRecuerdo.caption")} error={errors?.caption?.message}>
          {(a11y) => (
            <Input
              {...a11y}
              {...form.register(`images.${index}.caption`)}
              placeholder={t("pegarRecuerdo.captionPlaceholder")}
              className="h-13 bg-background font-postal text-3xl text-postal-tinta md:text-3xl"
            />
          )}
        </EditorField>
        <EditorField id={`${id}-alt`} label={t("pegarRecuerdo.alt")} error={errors?.alt?.message}>
          {(a11y) => <Input {...a11y} {...form.register(`images.${index}.alt`)} className={inputClass} />}
        </EditorField>
      </div>
    </li>
  );
}
