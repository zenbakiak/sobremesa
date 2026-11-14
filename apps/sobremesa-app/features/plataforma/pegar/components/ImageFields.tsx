"use client";

import { useState } from "react";
import { useFieldArray, useFormContext } from "react-hook-form";
import { t } from "@/lib/i18n";
import { compressPhoto } from "../../editor/compress";
import { IMAGE_MAX_BYTES, IMAGE_TYPES, IMAGES_MAX, type PasteKind, type PasteValues } from "../schema";
import { DropZone } from "./DropZone";
import { ImageItem } from "./ImageItem";

/** The images of a photo or illustration set: a drop zone for up to five, each made smaller in the browser like the
 *  recipe photos and refused if it still weighs more than 3 MB; then the list, in order, with caption and
 *  description. */
export function ImageFields({ kind }: { kind: PasteKind }) {
  const form = useFormContext<PasteValues>();
  const images = useFieldArray({ control: form.control, name: "images", keyName: "_id" });
  const [problems, setProblems] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const errors = form.formState.errors.images;
  const error = errors?.message ?? errors?.root?.message;
  const room = IMAGES_MAX - images.fields.length;

  const add = async (files: File[]) => {
    const found: string[] = [];
    if (files.length > room) found.push(t("pegarRecuerdo.tooMany", { n: IMAGES_MAX }));
    setBusy(true);
    for (const file of files.slice(0, Math.max(0, room))) {
      // The size is checked after compression: a large photo usually fits once made smaller.
      if (!IMAGE_TYPES.includes(file.type)) {
        found.push(`${file.name}: ${t("pegarRecuerdo.imageType")}`);
        continue;
      }
      try {
        const small = await compressPhoto(file);
        if (small.size > IMAGE_MAX_BYTES) found.push(t("pegarRecuerdo.imageTooBig", { name: file.name }));
        else
          images.append(
            { key: crypto.randomUUID(), file: small, caption: "", alt: "" },
            { shouldFocus: false },
          );
      } catch (err) {
        console.error("pegar: could not compress", err);
        found.push(t("pegarRecuerdo.imageUnreadable", { name: file.name }));
      }
    }
    setBusy(false);
    setProblems(found);
    if (form.formState.isSubmitted) void form.trigger("images");
  };

  return (
    <div className="flex flex-col gap-5">
      <DropZone
        id="pegar-images"
        text={t(busy ? "pegarRecuerdo.preparing" : "pegarRecuerdo.dropMany")}
        pick={t("pegarRecuerdo.pickMany")}
        help={t(`pegarRecuerdo.help.${kind}`)}
        accept={IMAGE_TYPES}
        multiple
        disabled={busy || room <= 0}
        invalid={!!error}
        describedBy={["pegar-images-help", error && "pegar-images-error"].filter(Boolean).join(" ")}
        onFiles={(files) => void add(files)}
      />
      {(problems.length > 0 || error) && (
        <div id="pegar-images-error" role="alert" className="flex flex-col gap-1 text-base text-destructive">
          {error && <p>{error}</p>}
          {problems.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      )}
      {images.fields.length > 0 && (
        <ol aria-label={t("pegarRecuerdo.images")} className="flex flex-col gap-3">
          {images.fields.map((item, i) => (
            <ImageItem
              key={item._id}
              item={item}
              index={i}
              count={images.fields.length}
              onMove={(to) => images.move(i, to)}
              onRemove={() => images.remove(i)}
            />
          ))}
        </ol>
      )}
    </div>
  );
}
