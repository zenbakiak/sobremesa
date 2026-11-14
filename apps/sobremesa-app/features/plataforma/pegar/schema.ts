// Rules of "Pegar un recuerdo" (PRD-11 §1, §2 and §7), with the server's limits (server/notes.go: bodyLimit,
// mediaRules, videoEmbeds, noteMissing) so people see a problem before sending; the server still decides. Only the
// fields of the chosen kind are checked: what was written for another kind stays in the form but isn't sent.
// Tested in schema.test.ts.

import { z } from "zod";
import { t } from "@/lib/i18n";

export const PASTE_KINDS = [
  "memory",
  "poem",
  "quote",
  "photo_set",
  "illustration_set",
  "video",
  "audio",
] as const;
export type PasteKind = (typeof PASTE_KINDS)[number];

export const TITLE_MAX = 200;
export const BODY_MAX = 10000;
export const ATTRIBUTION_MAX = 200;
export const SIGNATURE_MAX = 120;
export const CAPTION_MAX = 200; // media.title
export const ALT_MAX = 300;

const MB = 1024 * 1024; // as the server counts (2^20)
export const IMAGES_MAX = 5;
export const IMAGE_MAX_BYTES = 3 * MB;
export const VIDEO_MAX_BYTES = 30 * MB;
export const AUDIO_MAX_BYTES = 10 * MB;
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const VIDEO_TYPES = ["video/mp4"];
/** Uploaded (MP3, WAV) or recorded in the browser (WebM/Opus, OGG, MP4/AAC). */
export const AUDIO_TYPES = [
  "audio/mpeg",
  "audio/wav",
  "audio/x-wav",
  "audio/webm",
  "audio/ogg",
  "audio/mp4",
  "audio/x-m4a",
];

/** A file of the memory: a new one (`file`) or one already stored (`stored`, its media record). Caption and alt
 *  are only asked for images. */
export type PasteFile = {
  key: string;
  file?: File;
  stored?: { id: string; collectionId: string; file: string };
  caption: string;
  alt: string;
};

export type FileField = "images" | "video" | "audio";

/** Everything the form edits. `caption` is the video's caption (for a file or a link). */
export type PasteValues = {
  kind: PasteKind;
  title: string;
  body: string;
  attribution: string;
  signature: string;
  images: PasteFile[];
  video: PasteFile[];
  link: string;
  caption: string;
  audio: PasteFile[];
};
export type PasteField = keyof PasteValues;

/** The fields each kind shows (besides the signature), in the order of the form. */
export const KIND_FIELDS: Record<PasteKind, PasteField[]> = {
  memory: ["title", "body"],
  poem: ["title", "body", "attribution"],
  quote: ["body", "attribution"],
  photo_set: ["images"],
  illustration_set: ["images"],
  video: ["video", "link", "caption"],
  audio: ["audio", "title", "body"],
};

/** The file field of a kind, if it has one. */
export const fileFieldOf = (kind: PasteKind): FileField | undefined =>
  KIND_FIELDS[kind].find((f): f is FileField => f === "images" || f === "video" || f === "audio");

const FILE_RULES: Record<FileField, { types: string[]; maxBytes: number; max: number; type: string }> = {
  images: { types: IMAGE_TYPES, maxBytes: IMAGE_MAX_BYTES, max: IMAGES_MAX, type: "pegarRecuerdo.imageType" },
  video: { types: VIDEO_TYPES, maxBytes: VIDEO_MAX_BYTES, max: 1, type: "pegarRecuerdo.videoType" },
  audio: { types: AUDIO_TYPES, maxBytes: AUDIO_MAX_BYTES, max: 1, type: "pegarRecuerdo.audioType" },
};

/** Why `file` can't go in `field`, or undefined when it can. Images are checked again after compression. */
export function fileProblem(field: FileField, file: File) {
  const rule = FILE_RULES[field];
  if (!rule.types.includes(file.type)) return t(rule.type);
  if (file.size > rule.maxBytes) return t("pegarRecuerdo.fileSize", { n: rule.maxBytes / MB });
}

/** A YouTube or Vimeo link (the server normalizes it and refuses other providers). */
export function isVideoLink(s: string) {
  try {
    const url = new URL(s.trim());
    return (
      ["https:", "http:"].includes(url.protocol) &&
      /(^|\.)(youtube\.com|youtube-nocookie\.com|youtu\.be|vimeo\.com)$/.test(url.hostname)
    );
  } catch {
    return false;
  }
}

/** Characters as the server counts them (runes, not UTF-16 units). */
const length = (s: string) => [...s].length;

const file = z.object({
  key: z.string(),
  file: z.instanceof(File).optional(),
  stored: z.object({ id: z.string(), collectionId: z.string(), file: z.string() }).optional(),
  caption: z.string(),
  alt: z.string(),
});

/** What "Pegar en el álbum" asks for, kind by kind (the table of PRD-11 §1). */
export const pasteSchema = z
  .object({
    kind: z.enum(PASTE_KINDS),
    title: z.string(),
    body: z.string(),
    attribution: z.string(),
    signature: z.string(),
    images: z.array(file),
    video: z.array(file),
    link: z.string(),
    caption: z.string(),
    audio: z.array(file),
  })
  .superRefine((v, ctx) => {
    const issue = (path: (string | number)[], message: string) =>
      ctx.addIssue({ code: "custom", path, message });
    const text = (
      name: "title" | "body" | "attribution" | "signature" | "caption",
      max: number,
      needed = false,
    ) => {
      if (needed && v[name].trim() === "") issue([name], t("form.required"));
      else if (length(v[name]) > max) issue([name], t("form.tooLong", { n: max }));
    };
    const used = KIND_FIELDS[v.kind];
    const required = v.kind === "memory" || v.kind === "poem" || v.kind === "quote";

    if (used.includes("title")) text("title", TITLE_MAX, v.kind !== "audio");
    if (used.includes("body")) text("body", BODY_MAX, required);
    if (used.includes("attribution")) text("attribution", ATTRIBUTION_MAX);
    if (used.includes("caption")) text("caption", CAPTION_MAX);
    text("signature", SIGNATURE_MAX);

    const field = fileFieldOf(v.kind);
    if (!field) return;
    const files = v[field];
    files.forEach((f, i) => {
      const problem = f.file && fileProblem(field, f.file);
      if (problem) issue([field, i, "file"], problem);
      if (field !== "images") return;
      if (length(f.caption) > CAPTION_MAX)
        issue([field, i, "caption"], t("form.tooLong", { n: CAPTION_MAX }));
      if (f.alt.trim() === "") issue([field, i, "alt"], t("pegarRecuerdo.altRequired"));
      else if (length(f.alt) > ALT_MAX) issue([field, i, "alt"], t("form.tooLong", { n: ALT_MAX }));
    });
    if (files.length > FILE_RULES[field].max) {
      issue([field], t("pegarRecuerdo.tooMany", { n: FILE_RULES[field].max }));
    }

    if (field === "images" && !files.length) issue([field], t("pegarRecuerdo.imagesRequired"));
    if (field === "audio" && !files.length) issue([field], t("pegarRecuerdo.audioRequired"));
    if (field === "video") {
      const link = v.link.trim();
      if (link && files.length) issue(["link"], t("pegarRecuerdo.fileOrLink"));
      else if (link && !isVideoLink(link)) issue(["link"], t("pegarRecuerdo.linkInvalid"));
      else if (!link && !files.length) issue([field], t("pegarRecuerdo.videoRequired"));
    }
  });
