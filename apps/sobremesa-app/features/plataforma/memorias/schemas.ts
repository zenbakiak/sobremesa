// Rules of the memory form (PRD-07 §6), with the server's limits (notes in 4_notes_media_stats.go and noteMissing in
// server/notes.go) so people see a problem before sending; the server still decides. Tested in schemas.test.ts.

import { z } from "zod";
import type { NoteKind } from "@sobremesa/shared";
import { t } from "@/lib/i18n";
import type { Photo } from "../editor/schemas";

export const TITLE_MAX = 200;
export const SUMMARY_MAX = 600;
export const BODY_MAX = 20000;
export const NOTE_KINDS: NoteKind[] = ["memory", "story", "poem"];

/** Everything the form edits. Terms are split by taxonomy; `embeds` holds one link per line. */
export type MemoryValues = {
  title: string;
  kind: NoteKind | "";
  recipe: string;
  summary: string;
  body: string;
  cover: Photo;
  embeds: string;
  region: string;
  occasions: string[];
};
export type MemoryField = keyof MemoryValues;

/** The links of the `embeds` field, one per non-empty line. */
export const embedLinks = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

/** Only the shape of a link: which providers are accepted is the server's call (server/embeds). */
const isLink = (s: string) => {
  try {
    return ["https:", "http:"].includes(new URL(s).protocol);
  } catch {
    return false;
  }
};

const tooLong = (n: number) => t("form.tooLong", { n });
const text = (max: number) => z.string().max(max, tooLong(max));
const required = (max: number) => text(max).refine((s) => s.trim() !== "", t("form.required"));
const title = required(TITLE_MAX);
const embeds = z.string().refine((s) => embedLinks(s).every(isLink), t("memoryForm.embedsInvalid"));

/** What "Enviar a revisión" asks for: title, kind and body, besides the limits of every field. */
export const memorySchema = z.object({
  title,
  kind: z.enum([...NOTE_KINDS, ""]).refine((k) => k !== "", t("memoryForm.kindRequired")),
  recipe: z.string(),
  summary: text(SUMMARY_MAX),
  body: required(BODY_MAX),
  cover: z.union([z.instanceof(File), z.string()]),
  embeds,
  region: z.string(),
  occasions: z.array(z.string()),
});

/** What a draft may hold, field by field: the limits, not the rules for review (an empty body is saved; an empty
 *  title is not, since the note would get the slug "nota"). */
const DRAFT: Partial<Record<MemoryField, z.ZodType>> = {
  title,
  summary: text(SUMMARY_MAX),
  body: text(BODY_MAX),
  embeds,
};

/** Whether `value` of `field` can be saved to the draft as it is. */
export const savable = (field: MemoryField, value: unknown) => DRAFT[field]?.safeParse(value).success ?? true;
