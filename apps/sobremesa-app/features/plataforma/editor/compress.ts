// Photos of the stepper are checked and made smaller in the browser before they are uploaded (PRD-07 §3): longest
// side up to 2000 px, WebP (JPEG where the browser can't write WebP) at quality 0.8. Tested in compress.test.ts.

import { t } from "@/lib/i18n";

/** The limit for the file the person picks; the server limits the field to the same size. */
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;
export const PHOTO_MAX_SIDE = 2000;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const QUALITY = 0.8;

/** Why `file` can't be used as a photo, or undefined when it can. */
export function photoProblem(file: File) {
  if (!PHOTO_TYPES.includes(file.type)) return t("recipeForm.photoType");
  if (file.size > PHOTO_MAX_BYTES) return t("recipeForm.photoSize", { n: PHOTO_MAX_BYTES / 1024 / 1024 });
}

/** The size that fits `width`×`height` within `max` on its longest side, keeping the proportion (never larger). */
export function fitWithin(width: number, height: number, max = PHOTO_MAX_SIDE) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

type Image = { width: number; height: number; close?: () => void };

/** Reads and writes images; the browser's canvas by default, a fake one in tests (jsdom has no canvas). */
export type Codec = {
  decode: (file: File) => Promise<Image>;
  encode: (
    image: Image,
    width: number,
    height: number,
    type: string,
    quality: number,
  ) => Promise<Blob | null>;
};

const canvasCodec: Codec = {
  decode: (file) => createImageBitmap(file),
  encode: (image, width, height, type, quality) => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("compress: the browser gave no 2D canvas to resize the photo");
    ctx.drawImage(image as CanvasImageSource, 0, 0, width, height);
    return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
  },
};

/** `file` resized and re-encoded. The original comes back when it is already small and the result isn't smaller.
 *  Call photoProblem first: this doesn't check the type or the size. */
export async function compressPhoto(file: File, codec: Codec = canvasCodec): Promise<File> {
  const image = await codec.decode(file);
  try {
    const { width, height } = fitWithin(image.width, image.height);
    const resized = width !== image.width || height !== image.height;
    for (const type of ["image/webp", "image/jpeg"]) {
      const blob = await codec.encode(image, width, height, type, QUALITY);
      // A browser that can't write a type returns PNG instead: try the next one.
      if (!blob || blob.type !== type) continue;
      if (!resized && blob.size >= file.size) return file;
      const name = `${file.name.replace(/\.[^.]*$/, "") || "foto"}.${type === "image/webp" ? "webp" : "jpg"}`;
      return new File([blob], name, { type });
    }
    return file;
  } finally {
    image.close?.();
  }
}
