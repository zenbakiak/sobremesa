import { ClientResponseError } from "pocketbase";
import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import { t } from "@/lib/i18n";

// PocketBase validation codes that people meet in these forms, in Spanish; any other keeps the server's message.
const codes: Record<string, string> = {
  validation_required: "form.required",
  validation_is_email: "form.emailInvalid",
  validation_not_unique: "form.emailTaken",
  validation_values_mismatch: "form.passwordMismatch",
  validation_invalid_old_password: "form.oldPasswordInvalid",
};

export type ServerErrors = { fields: Record<string, string>; form?: string };

/** Whether a sign-in failed because the account is suspended (PRD-25): only with the right credentials, so a wrong
 *  password still gets the usual answer. Told by the server's code, not its text. */
export function isSuspended(err: unknown) {
  return err instanceof ClientResponseError && err.response?.data?.account?.code === "account_suspended";
}

/** Splits a failed request into messages per field (`err.data.data`) and one for the whole form. `rejected` is the
 *  form message for a 400 without field errors (a wrong password when signing in). */
export function serverErrors(err: unknown, rejected = t("form.rejected")): ServerErrors {
  if (!(err instanceof ClientResponseError)) return { fields: {}, form: t("form.unexpected") };
  const data: Record<string, { code?: string; message?: string }> = err.response?.data ?? {};
  const fields = Object.fromEntries(
    Object.entries(data).map(([field, e]) => [
      field,
      e.code && codes[e.code] ? t(codes[e.code]) : (e.message ?? t("form.unexpected")),
    ]),
  );
  if (Object.keys(fields).length) return { fields };
  if (err.status === 0) return { fields, form: t("form.offline") };
  return { fields, form: err.status === 400 ? rejected : t("form.unexpected") };
}

/** Shows a failed save on the form: each error on its field, and on the form itself whatever matches no field. */
export function showServerErrors<T extends FieldValues>(
  form: UseFormReturn<T>,
  err: unknown,
  rejected?: string,
) {
  const { fields, form: message } = serverErrors(err, rejected);
  const values = form.getValues();
  const rest: string[] = message ? [message] : [];
  for (const [name, msg] of Object.entries(fields)) {
    if (name in values) form.setError(name as Path<T>, { message: msg });
    else rest.push(msg);
  }
  if (rest.length) form.setError("root", { message: rest.join(" ") });
}
