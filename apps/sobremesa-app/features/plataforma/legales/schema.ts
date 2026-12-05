// The form of a legal page (issue #91). Its rules mirror `legal_pages` (server/migrations/9k_legal_pages.go) so the
// admin sees the problem before sending; the server still decides. The slug and `author` are never sent: the page
// keeps its address and the server sets the author. Tested in schema.test.ts.

import { z } from "zod";
import type { LegalPage } from "@sobremesa/shared";
import { t } from "@/lib/i18n";

export const TITLE_MAX = 120;
export const BODY_MAX = 100000;

export const legalSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, t("legalAdmin.titleRequired"))
    .max(TITLE_MAX, t("form.tooLong", { n: TITLE_MAX })),
  body: z
    .string()
    .trim()
    .max(BODY_MAX, t("form.tooLong", { n: BODY_MAX })),
});
export type LegalValues = z.infer<typeof legalSchema>;

export const legalValues = ({ title, body }: LegalPage): LegalValues => ({ title, body });
