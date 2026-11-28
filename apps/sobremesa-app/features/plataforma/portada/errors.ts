// A failed save of a hero slide, split for its form: PocketBase's error of each field on that field, anything else
// (another field, no field, no connection) on the whole form. Tested in errors.test.ts.

import { ClientResponseError } from "pocketbase";
import { t } from "@/lib/i18n";
import type { SlideValues } from "./schema";

type Name = keyof SlideValues;
const names = new Set<string>(["content", "preset", "duration", "order", "active", "background_image"]);

export function slideErrors(err: unknown): { fields: Partial<Record<Name, string>>; form?: string } {
  if (!(err instanceof ClientResponseError)) return { fields: {}, form: t("form.unexpected") };
  if (err.status === 0) return { fields: {}, form: t("form.offline") };
  if (err.status === 403) return { fields: {}, form: t("heroSlides.notAuthorizedBody") };
  if (err.status === 404) return { fields: {}, form: t("heroSlides.notFound") };
  const data: Record<string, { message?: string }> = err.response?.data ?? {};
  const fields: Partial<Record<Name, string>> = {};
  const rest: string[] = [];
  for (const [name, e] of Object.entries(data)) {
    const message = e.message ?? t("form.rejected");
    if (names.has(name)) fields[name as Name] = message;
    else rest.push(message);
  }
  if (!Object.keys(fields).length && !rest.length) rest.push(t("form.rejected"));
  return { fields, form: rest.join(" ") || undefined };
}
