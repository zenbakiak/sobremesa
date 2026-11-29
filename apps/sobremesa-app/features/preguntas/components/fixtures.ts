import type { Faq, FaqCategory } from "@sobremesa/shared";

/** Records for the tests of the FAQ page. */
export const category = (id: string, order: number, nav_label = ""): FaqCategory => ({
  id,
  collectionId: "faqc",
  collectionName: "faq_categories",
  name: `Categoría ${id}`,
  nav_label,
  slug: `cat-${id}`,
  order,
  author: "u1",
  created: "2026-11-28 10:00:00.000Z",
  updated: "2026-11-28 10:00:00.000Z",
});

export const faq = (id: string, cat: string, answer = `Respuesta de ${id}`): Faq => ({
  id,
  collectionId: "faq",
  collectionName: "faqs",
  question: `¿Pregunta ${id}?`,
  answer,
  category: cat,
  order: 0,
  active: true,
  author: "u1",
  created: "2026-11-28 10:00:00.000Z",
  updated: "2026-11-28 10:00:00.000Z",
});
