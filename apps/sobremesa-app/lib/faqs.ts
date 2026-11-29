// Frequently asked questions (PRD-16) grouped by their category, for the public page and its administration.
// Pure functions: tested in faqs.test.ts.

import type { Faq, FaqCategory } from "@sobremesa/shared";
import { plainText } from "./seo";

export type FaqGroup = { category: FaqCategory; faqs: Faq[] };

const byOrder = (a: { order: number; created: string }, b: { order: number; created: string }) =>
  a.order - b.order || a.created.localeCompare(b.created);

/** The categories in their `order`, each with its questions in theirs. `onlyActive` (the public page) leaves out
 *  inactive questions and the categories left without any; otherwise every category shows, empty or not. */
export function groupFaqs(categories: FaqCategory[], faqs: Faq[], onlyActive = true): FaqGroup[] {
  const shown = onlyActive ? faqs.filter((f) => f.active) : faqs;
  return [...categories]
    .sort(byOrder)
    .map((category) => ({
      category,
      faqs: shown.filter((f) => f.category === category.id).sort(byOrder),
    }))
    .filter((g) => !onlyActive || g.faqs.length > 0);
}

/** The label of a category in the side menu: its `nav_label`, or its name when that is empty. */
export const navLabel = (c: FaqCategory) => c.nav_label.trim() || c.name;

/** schema.org FAQPage with the questions shown (Google rich results); the answers as plain text. */
export function faqJsonLd(groups: FaqGroup[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: groups.flatMap((g) =>
      g.faqs.map((f) => ({
        "@type": "Question",
        name: f.question,
        acceptedAnswer: { "@type": "Answer", text: plainText(f.answer) },
      })),
    ),
  };
}
