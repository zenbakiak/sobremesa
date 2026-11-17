// Photos are made smaller in the browser before they are uploaded (PRD-13): the server keeps no image over 2 MB.
// browser-image-compression does the work in a web worker; its script is served from public/vendor/ (copied from
// node_modules by the predev/prebuild scripts), never from its CDN. Tested in images.test.ts.

import { t } from "@/lib/i18n";

/** The only limit for a stored image; the server limits recipes.cover, users.avatar and media images the same. */
export const IMAGE_MAX_BYTES = 2 * 1024 * 1024;
/** A larger original could leave a phone without memory while it is decoded. */
export const IMAGE_ORIGINAL_MAX_BYTES = 25 * 1024 * 1024;
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_SIDE = 2000;
const TARGET_MB = 1.8; // a margin under IMAGE_MAX_BYTES
const QUALITY = 0.8;
const WORKER_PATH = "/vendor/browser-image-compression.js";

/** Why `file` can't be prepared, or undefined when it can. Its size after preparing is checked by the caller. */
export function imageProblem(file: File) {
  if (!IMAGE_TYPES.includes(file.type)) return t("images.type");
  if (file.size > IMAGE_ORIGINAL_MAX_BYTES)
    return t("images.original", { n: IMAGE_ORIGINAL_MAX_BYTES / 1024 / 1024 });
}

/** The longest side of `file` in pixels. */
async function longestSide(file: File) {
  const image = await createImageBitmap(file);
  try {
    return Math.max(image.width, image.height);
  } finally {
    image.close();
  }
}

/** `file` resized to `maxSide` on its longest side and re-encoded as WebP (JPEG where the browser can't write WebP),
 *  with its metadata (GPS included) left out and its EXIF orientation applied. The original comes back when it is
 *  already within `maxSide` and the result isn't smaller. Call imageProblem first: this doesn't check the type. */
export async function prepareImage(
  file: File,
  { maxSide = MAX_SIDE }: { maxSide?: number } = {},
): Promise<File> {
  // Loaded on the first photo picked, so pages that upload nothing don't carry it.
  const { default: compress } = await import("browser-image-compression");
  try {
    for (const type of ["image/webp", "image/jpeg"]) {
      const out = await compress(file, {
        maxWidthOrHeight: maxSide,
        maxSizeMB: TARGET_MB,
        fileType: type,
        initialQuality: QUALITY,
        // The worker's importScripts runs from a blob: URL, where a path alone doesn't resolve.
        libURL: new URL(WORKER_PATH, location.origin).href,
      });
      // A browser that can't write a type gives PNG instead: try the next one.
      if (out.type !== type) continue;
      if (out.size >= file.size && (await longestSide(file)) <= maxSide) return file;
      const name = `${file.name.replace(/\.[^.]*$/, "") || "foto"}.${type === "image/webp" ? "webp" : "jpg"}`;
      return new File([out], name, { type, lastModified: file.lastModified });
    }
  } catch (err) {
    throw new Error(`images: could not read "${file.name}" (${file.type}, ${file.size} bytes)`, {
      cause: err,
    });
  }
  throw new Error(`images: the browser wrote neither WebP nor JPEG for "${file.name}"`);
}
