// The 400 of "Enviar a revisión" (docs/api.md, Flujo editorial) on the editor's fields. Tested in review-errors.test.ts.

import { ClientResponseError } from "pocketbase";
import { t } from "@/lib/i18n";
import { type RecipeField, stepOf } from "./schemas";

/** Our message for a field error the server names by its code (a slug, PRD-25). */
const CODE_MESSAGE: Record<string, string> = {
  invalid_slug: t("recipeForm.slugInvalid"),
  slug_taken: t("recipeForm.slugTaken"),
};

/** Each field error of the server on the form's field `fieldOf` gives it (none: not the form's), and the server's
 *  message for the toast. */
export function fieldErrors<F extends string>(err: unknown, fieldOf: (name: string) => F | undefined) {
  const fields: Partial<Record<F, string>> = {};
  if (!(err instanceof ClientResponseError)) return { fields, message: t("form.unexpected") };
  const data: Record<string, { code?: string; message?: string }> = err.response?.data ?? {};
  for (const [name, e] of Object.entries(data)) {
    const field = fieldOf(name);
    if (field) fields[field] = CODE_MESSAGE[e.code ?? ""] ?? (e.message || t("form.required"));
  }
  const message = err.status === 0 ? t("form.offline") : err.response?.message || t("form.unexpected");
  return { fields, message };
}

/** Server fields that the stepper shows under another name: the region is one of `terms`. */
const FIELD: Record<string, RecipeField> = { terms: "region" };

export type ReviewErrors = { fields: Partial<Record<RecipeField, string>>; message: string; step: number };

/** fieldErrors on the stepper, and the first step that has an error (-1 when none of them is the form's). */
export function reviewErrors(err: unknown): ReviewErrors {
  const { fields, message } = fieldErrors(err, (name) => {
    const field = FIELD[name] ?? name;
    return stepOf(field) >= 0 ? (field as RecipeField) : undefined;
  });
  const steps = Object.keys(fields).map(stepOf);
  return { fields, message, step: steps.length ? Math.min(...steps) : -1 };
}
