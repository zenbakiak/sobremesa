// /plataforma/preguntas (PRD-16): the frequently asked questions and their categories, read and written by admins
// with the SDK. The API rules let only admins write and give them the inactive questions too (docs/api.md).

import { queryOptions } from "@tanstack/react-query";
import type { Faq, FaqCategory } from "@sobremesa/shared";
import { pb } from "@/lib/pb";
import type { CategoryValues, FaqValues } from "./schema";

export const FAQS_KEY = ["faqs"] as const;
export const CATEGORIES_KEY = ["faq_categories"] as const;

const sort = "order,created";

/** Every question, active or not. */
export const faqsQuery = () =>
  queryOptions({
    queryKey: FAQS_KEY,
    queryFn: () => pb().collection("faqs").getFullList<Faq>({ sort, requestKey: null }),
  });

export const faqQuery = (id: string) =>
  queryOptions({
    queryKey: [...FAQS_KEY, id],
    queryFn: () => pb().collection("faqs").getOne<Faq>(id, { requestKey: null }),
  });

export const categoriesQuery = () =>
  queryOptions({
    queryKey: CATEGORIES_KEY,
    queryFn: () => pb().collection("faq_categories").getFullList<FaqCategory>({ sort, requestKey: null }),
  });

/** Creates the question, or updates the one with `id`. */
export function saveFaq(values: FaqValues, id?: string) {
  const faqs = pb().collection("faqs");
  return id ? faqs.update<Faq>(id, values) : faqs.create<Faq>(values);
}

export const deleteFaq = (id: string) => pb().collection("faqs").delete(id);

/** Creates the category, or updates the one with `id`. */
export function saveCategory(values: CategoryValues, id?: string) {
  const categories = pb().collection("faq_categories");
  return id ? categories.update<FaqCategory>(id, values) : categories.create<FaqCategory>(values);
}

export const deleteCategory = (id: string) => pb().collection("faq_categories").delete(id);
