// The forms of a frequently asked question and of its category (PRD-16). Their rules mirror `faqs` and
// `faq_categories` (server/migrations/9e_faqs.go) so the admin sees the problem before sending; the server still
// decides. `author` is never sent: the server sets it. Tested in schema.test.ts.

import { z } from "zod";
import type { Faq, FaqCategory } from "@sobremesa/shared";
import { t } from "@/lib/i18n";

export const QUESTION_MAX = 200;
export const ANSWER_MAX = 5000;
export const NAME_MAX = 80;
export const NAV_LABEL_MAX = 40;

const whole = () => z.number(t("faqAdmin.number")).int(t("faqAdmin.number"));
const text = (max: number, required?: string) => {
  const s = z
    .string()
    .trim()
    .max(max, t("form.tooLong", { n: max }));
  return required ? s.min(1, required) : s;
};

export const faqSchema = z.object({
  category: z.string().min(1, t("faqAdmin.categoryRequired")),
  question: text(QUESTION_MAX, t("faqAdmin.questionRequired")),
  answer: text(ANSWER_MAX, t("faqAdmin.answerRequired")),
  order: whole(),
  active: z.boolean(),
});
export type FaqValues = z.infer<typeof faqSchema>;

/** The form's values for `faq`, or for a new one in `category` after the last `order` there is. */
export function faqValues(faq: Faq | undefined, category = "", nextOrder = 0): FaqValues {
  if (!faq) return { category, question: "", answer: "", order: nextOrder, active: true };
  const { question, answer, order, active } = faq;
  return { category: faq.category, question, answer, order, active };
}

export const categorySchema = z.object({
  name: text(NAME_MAX, t("faqAdmin.nameRequired")),
  nav_label: text(NAV_LABEL_MAX),
  order: whole(),
});
export type CategoryValues = z.infer<typeof categorySchema>;

/** The form's values for `category`, or for a new one after the last `order` there is. The slug is the server's:
 *  it makes one from the name when the category is created. */
export function categoryValues(category: FaqCategory | undefined, nextOrder = 0): CategoryValues {
  if (!category) return { name: "", nav_label: "", order: nextOrder };
  return { name: category.name, nav_label: category.nav_label, order: category.order };
}
