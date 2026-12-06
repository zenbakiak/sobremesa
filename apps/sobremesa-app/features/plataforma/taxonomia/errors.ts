// A failed save, delete or move of a taxonomy or a term, split like a question's (../preguntas/errors.ts): the
// server's Spanish reason (a term in use, a destination of another taxonomy…) on the field or the form.

import { t } from "@/lib/i18n";
import { faqErrors } from "../preguntas/errors";

export const taxonomyErrors = <Name extends string>(err: unknown, names: readonly Name[]) =>
  faqErrors(err, names, {
    notAuthorized: t("taxonomyAdmin.notAuthorizedBody"),
    notFound: t("taxonomyAdmin.notFound"),
  });
