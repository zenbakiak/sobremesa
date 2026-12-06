// A failed save, delete or move of a taxonomy or a term, split like a question's (../preguntas/errors.ts): the
// server's Spanish reason (a term in use, a destination of another taxonomy…) on the field or the form.

import { ClientResponseError } from "pocketbase";
import { t } from "@/lib/i18n";
import { faqErrors } from "../preguntas/errors";

export const taxonomyErrors = <Name extends string>(err: unknown, names: readonly Name[]) =>
  faqErrors(err, names, {
    notAuthorized: t("taxonomyAdmin.notAuthorizedBody"),
    notFound: t("taxonomyAdmin.notFound"),
  });

/** A refused removal of a term from recipes and memories (400, 403, 404) says the server's own reason; anything else
 *  (no connection, a 500, a refusal without a reason) what taxonomyErrors says. */
export function clearError(err: unknown) {
  const refused = err instanceof ClientResponseError && [400, 403, 404].includes(err.status);
  return (refused && err.response?.message) || taxonomyErrors(err, []).form;
}
