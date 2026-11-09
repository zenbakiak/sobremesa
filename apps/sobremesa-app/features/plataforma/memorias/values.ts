// Note record <-> memory form values, and the changed fields -> the body of an update. Tested in values.test.ts.

import type { Note, Term } from "@sobremesa/shared";
import type { TermOptions } from "../editor/values";
import { embedLinks, type MemoryField, type MemoryValues } from "./schemas";

export const EMPTY_VALUES: MemoryValues = {
  title: "",
  kind: "memory",
  recipe: "",
  summary: "",
  body: "",
  cover: "",
  embeds: "",
  region: "",
  occasions: [],
};

/** The form's values for a stored note. */
export function valuesFrom(note: Note, options: TermOptions): MemoryValues {
  const has = (list: Term[]) => note.terms.filter((id) => list.some((term) => term.id === id));
  return {
    title: note.title,
    kind: note.kind || "memory",
    recipe: note.recipe ?? "",
    summary: note.summary ?? "",
    body: note.body ?? "",
    cover: note.cover ?? "",
    embeds: (note.embeds ?? []).map((e) => e.url).join("\n"),
    region: has(options.states)[0] ?? "",
    occasions: has(options.occasions),
  };
}

/** What the server holds of the form's `values` where they differ from what the form shows: the kind starts as
 *  "memory" in the form, and has to be saved when the note has none. */
export function storedValues(note: Note | null, values: MemoryValues): MemoryValues {
  return { ...values, kind: note?.kind ?? "" };
}

/** Terms of the note the form doesn't show (another taxonomy, a municipality, an inactive term): kept on every
 *  save. */
export function otherTerms(note: Note, values: MemoryValues) {
  const shown = new Set([values.region, ...values.occasions]);
  return note.terms.filter((id) => !shown.has(id));
}

/** The body of the update for the `changed` fields: terms are joined back into `terms`, the links go as a list
 *  (the server turns each into {url, provider, src}) and a removed cover as null. */
export function patchFor(changed: MemoryField[], values: MemoryValues, otherTerms: string[]) {
  const body: Record<string, unknown> = {};
  for (const field of changed) {
    if (field === "region" || field === "occasions") {
      body.terms = [values.region, ...values.occasions, ...otherTerms].filter(Boolean);
    } else if (field === "embeds") {
      body.embeds = embedLinks(values.embeds);
    } else if (field === "cover") {
      body.cover = values.cover === "" ? null : values.cover;
    } else {
      body[field] = values[field];
    }
  }
  return body;
}
