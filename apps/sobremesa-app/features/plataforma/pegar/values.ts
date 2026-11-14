// Note and media records <-> the values of "Pegar un recuerdo", and the server's 400 on its fields. Tested in
// values.test.ts.

import type { Media, Note } from "@sobremesa/shared";
import { fieldErrors } from "../editor/review-errors";
import {
  type FileField,
  fileFieldOf,
  KIND_FIELDS,
  PASTE_KINDS,
  type PasteField,
  type PasteFile,
  type PasteKind,
  type PasteValues,
} from "./schema";

export const emptyValues = (kind: PasteKind = "memory"): PasteValues => ({
  kind,
  title: "",
  body: "",
  attribution: "",
  signature: "",
  images: [],
  video: [],
  link: "",
  caption: "",
  audio: [],
});

const isPasteKind = (kind: string): kind is PasteKind => (PASTE_KINDS as readonly string[]).includes(kind);

/** A stored media record as a file of the form. */
export const storedFile = (m: Media): PasteFile => ({
  key: m.id,
  stored: { id: m.id, collectionId: m.collectionId, file: m.file },
  caption: m.title ?? "",
  alt: m.alt ?? "",
});

/** The form's values for a stored note and its media (in order). An older `story` opens as a memory. A video keeps
 *  its caption in the note's title (a link has no media record to hold it). */
export function valuesFrom(note: Note, media: Media[]): PasteValues {
  const kind = isPasteKind(note.kind) ? note.kind : "memory";
  const values = {
    ...emptyValues(kind),
    title: kind === "video" ? "" : note.title,
    caption: kind === "video" ? note.title : "",
    body: note.body ?? "",
    attribution: note.attribution ?? "",
    signature: note.signature ?? "",
    link: note.embeds?.[0]?.url ?? "",
  };
  const field = fileFieldOf(kind);
  if (field) values[field] = media.map(storedFile);
  return values;
}

/** The note's fields for `values`: only those of its kind; the rest go empty so nothing from another kind stays. */
export function noteFields(v: PasteValues) {
  const used = KIND_FIELDS[v.kind];
  const has = (f: PasteField) => used.includes(f);
  const link = v.link.trim();
  return {
    kind: v.kind,
    title: v.kind === "video" ? v.caption.trim() : has("title") ? v.title.trim() : "",
    body: has("body") ? v.body : "",
    attribution: has("attribution") ? v.attribution.trim() : "",
    signature: v.signature.trim(),
    embeds: v.kind === "video" && link ? [link] : [],
  };
}

/** The media fields of file `f` of `field`: an image has its own caption and alt; the video takes the form's
 *  caption and the audio its title. */
export function mediaFields(field: FileField, f: PasteFile, v: PasteValues) {
  if (field === "images") return { title: f.caption.trim(), alt: f.alt.trim() };
  return { title: (field === "video" ? v.caption : v.title).trim(), alt: "" };
}

/** Server field names on the form's fields for `kind`: a video's title is its caption, its embeds the link, and
 *  any media error belongs to the kind's file field. */
export function pasteErrors(err: unknown, kind: PasteKind) {
  const files = fileFieldOf(kind);
  return fieldErrors<PasteField>(err, (name) => {
    if (name === "title") return kind === "video" ? "caption" : "title";
    if (name === "embeds") return "link";
    if (name === "media" || name === "file" || name === "alt") return files;
    if (name === "body" || name === "attribution" || name === "signature") return name;
  });
}
