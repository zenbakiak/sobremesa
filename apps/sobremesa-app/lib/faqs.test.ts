import type { Faq, FaqCategory } from "@sobremesa/shared";
import { describe, expect, it } from "vitest";
import { faqJsonLd, groupFaqs, navLabel } from "./faqs";

const category = (id: string, order: number, nav_label = ""): FaqCategory => ({
  id,
  collectionId: "faqc",
  collectionName: "faq_categories",
  name: `Categoría ${id}`,
  nav_label,
  slug: id,
  order,
  author: "u1",
  created: "2026-11-28 10:00:00.000Z",
  updated: "2026-11-28 10:00:00.000Z",
});

const faq = (
  id: string,
  cat: string,
  order: number,
  active = true,
  created = "2026-11-28 10:00:00.000Z",
): Faq => ({
  id,
  collectionId: "faq",
  collectionName: "faqs",
  question: `¿${id}?`,
  answer: `**Respuesta** de ${id}`,
  category: cat,
  order,
  active,
  author: "u1",
  created,
  updated: created,
});

const ids = (groups: ReturnType<typeof groupFaqs>) =>
  groups.map((g) => [g.category.id, g.faqs.map((f) => f.id)]);

describe("groupFaqs", () => {
  const categories = [category("b", 2), category("a", 1), category("vacia", 0), category("apagada", 3)];
  const faqs = [
    faq("a2", "a", 5),
    faq("b1", "b", 0),
    faq("a1", "a", 1),
    faq("a0", "a", 1, true, "2026-11-27 10:00:00.000Z"),
    faq("x", "apagada", 0, false),
    faq("a-off", "a", 0, false),
  ];

  it("orders categories and their questions by order (then by age), without inactive ones or empty categories", () => {
    expect(ids(groupFaqs(categories, faqs))).toEqual([
      ["a", ["a0", "a1", "a2"]],
      ["b", ["b1"]],
    ]);
  });

  it("keeps every category and the inactive questions for the administration", () => {
    expect(ids(groupFaqs(categories, faqs, false))).toEqual([
      ["vacia", []],
      ["a", ["a-off", "a0", "a1", "a2"]],
      ["b", ["b1"]],
      ["apagada", ["x"]],
    ]);
  });
});

describe("navLabel", () => {
  it("uses the short label, or the name when it is empty", () => {
    expect(navLabel(category("a", 0, "Corto"))).toBe("Corto");
    expect(navLabel(category("a", 0, "  "))).toBe("Categoría a");
  });
});

describe("faqJsonLd", () => {
  it("lists every shown question with its answer in plain text", () => {
    const ld = faqJsonLd(groupFaqs([category("a", 0)], [faq("a1", "a", 0), faq("off", "a", 1, false)]));
    expect(ld).toEqual({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: [
        { "@type": "Question", name: "¿a1?", acceptedAnswer: { "@type": "Answer", text: "Respuesta de a1" } },
      ],
    });
  });
});
