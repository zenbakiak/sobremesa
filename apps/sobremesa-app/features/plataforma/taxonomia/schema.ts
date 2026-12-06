// The forms of a taxonomy and of one of its terms (issue #152), and what each sends. `key` is never sent: the server
// makes it from the Spanish name and keeps it. A name keeps its other languages and `meta` its other keys. Tested in
// schema.test.ts.

import { z } from "zod";
import type { Taxonomy, Term } from "@sobremesa/shared";
import { t } from "@/lib/i18n";

export const NAME_MAX = 80;
export const DESCRIPTION_MAX = 500;

const name = () =>
  z
    .string()
    .trim()
    .min(1, t("taxonomyAdmin.nameRequired"))
    .max(NAME_MAX, t("form.tooLong", { n: NAME_MAX }));

export const taxonomySchema = z.object({
  name: name(),
  description: z
    .string()
    .trim()
    .max(DESCRIPTION_MAX, t("form.tooLong", { n: DESCRIPTION_MAX })),
  multiple: z.boolean(),
});
export type TaxonomyValues = z.infer<typeof taxonomySchema>;

export const taxonomyValues = (taxonomy?: Taxonomy): TaxonomyValues => ({
  name: taxonomy?.name.es ?? "",
  description: taxonomy?.description ?? "",
  multiple: taxonomy?.multiple ?? false,
});

/** The body of a create or an update of `taxonomy`. Without `sort` a new one goes last. */
export const taxonomyBody = (values: TaxonomyValues, taxonomy?: Taxonomy) => ({
  name: { ...taxonomy?.name, es: values.name },
  description: values.description,
  multiple: values.multiple,
});

export const termSchema = z.object({ name: name(), synonyms: z.string() });
export type TermValues = z.infer<typeof termSchema>;

/** The words of a comma-separated list, trimmed, without empty ones or repeats. */
export const parseSynonyms = (text: string) => [
  ...new Set(
    text
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  ),
];

const synonymsOf = (term?: Term) => {
  const list = term?.meta?.synonyms;
  return Array.isArray(list) ? list.filter((s): s is string => typeof s === "string") : [];
};

export const termValues = (term?: Term): TermValues => ({
  name: term?.name.es ?? "",
  synonyms: synonymsOf(term).join(", "),
});

/** The body of a create (in `taxonomy`, visible: `active` has no default and would be false) or an update of `term`;
 *  the taxonomy of a term never changes and its visibility has its own box, so an update leaves both out. Without
 *  `sort` a new one goes last. */
export function termBody(values: TermValues, taxonomy: string, term?: Term) {
  const body = {
    name: { ...term?.name, es: values.name },
    meta: { ...term?.meta, synonyms: parseSynonyms(values.synonyms) },
  };
  return term ? body : { ...body, taxonomy, active: true };
}

/** Whether a record changed elsewhere in what its form shows (these collections have no `updated`). */
export const changed = <V extends object>(opened: V, now: V) =>
  JSON.stringify(opened) !== JSON.stringify(now);
