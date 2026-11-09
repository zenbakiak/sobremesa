// The files of a memory (`media`): which ones can be uploaded, how they show, and their order. Tested in media.test.ts.

import type { Media } from "@sobremesa/shared";
import { t } from "@/lib/i18n";

/** The server's limit and types for media.file (4_notes_media_stats.go). */
export const MEDIA_MAX_BYTES = 200 * 1024 * 1024;
export const MEDIA_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "audio/mpeg",
  "audio/mp4",
  "audio/x-m4a",
  "audio/ogg",
  "audio/webm",
  "audio/wav",
  "audio/x-wav",
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "application/pdf",
];

/** Why `file` can't be added to a memory, or undefined when it can. */
export function mediaProblem(file: File) {
  if (!MEDIA_TYPES.includes(file.type)) return t("memoryForm.mediaType");
  if (file.size > MEDIA_MAX_BYTES) return t("memoryForm.mediaSize", { n: MEDIA_MAX_BYTES / 1024 / 1024 });
}

export type MediaKind = "image" | "audio" | "video" | "pdf";

/** What a stored file is, by its name (the record keeps no type). */
export function mediaKind(name: string): MediaKind {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (["jpg", "jpeg", "png", "webp", "gif"].includes(ext)) return "image";
  if (["mp3", "m4a", "ogg", "oga", "weba", "wav"].includes(ext)) return "audio";
  if (ext === "pdf") return "pdf";
  return "video";
}

/** The `sort` of a file added after `items`. */
export const nextSort = (items: Pick<Media, "sort">[]) => Math.max(0, ...items.map((m) => m.sort + 1));

/** The `sort` updates that move the item at `from` to `to`: every item gets its position, and only those whose
 *  `sort` changes are sent (items uploaded elsewhere may share a `sort`). */
export function reorder(items: Pick<Media, "id" | "sort">[], from: number, to: number) {
  if (to < 0 || to >= items.length || from === to) return [];
  const order = [...items];
  const [moved] = order.splice(from, 1);
  order.splice(to, 0, moved);
  return order.flatMap((item, sort) => (item.sort === sort ? [] : [{ id: item.id, sort }]));
}
