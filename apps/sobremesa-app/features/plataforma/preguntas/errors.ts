// A failed save of a question or a category, split for its form: PocketBase's error of each of the form's fields
// on that field, anything else (another field, no field, no connection) on the whole form. The legal pages
// (../legales) use it too, with their own `texts`. Tested in errors.test.ts.

import { ClientResponseError } from "pocketbase";
import { t } from "@/lib/i18n";

export function faqErrors<Name extends string>(
  err: unknown,
  names: readonly Name[],
  texts = { notAuthorized: t("faqAdmin.notAuthorizedBody"), notFound: t("faqAdmin.notFound") },
): { fields: Partial<Record<Name, string>>; form?: string } {
  if (!(err instanceof ClientResponseError)) return { fields: {}, form: t("form.unexpected") };
  if (err.status === 0) return { fields: {}, form: t("form.offline") };
  if (err.status === 403) return { fields: {}, form: texts.notAuthorized };
  if (err.status === 404) return { fields: {}, form: texts.notFound };
  const data: Record<string, { message?: string }> = err.response?.data ?? {};
  const fields: Partial<Record<Name, string>> = {};
  const rest: string[] = [];
  for (const [name, e] of Object.entries(data)) {
    const message = e.message ?? t("form.rejected");
    if ((names as readonly string[]).includes(name)) fields[name as Name] = message;
    else rest.push(message);
  }
  // A refusal without fields (deleting a category with questions) brings its reason in `message`.
  if (!Object.keys(fields).length && !rest.length) rest.push(err.response?.message || t("form.rejected"));
  return { fields, form: rest.join(" ") || undefined };
}
