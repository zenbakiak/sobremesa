"use client";

import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLinkIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { groupFaqs } from "@/lib/faqs";
import { t } from "@/lib/i18n";
import { useLive } from "@/lib/live";
import { CATEGORIES_KEY, FAQS_KEY, categoriesQuery, faqsQuery } from "../queries";
import { CategoryForm } from "./CategoryForm";
import { FaqItem } from "./FaqItem";

/** /plataforma/preguntas: the categories (each editable in its row, plus one to add), then every question grouped by
 *  category in the page's order, inactive ones included, and the way to a new one. Refreshes itself when a question
 *  or a category changes elsewhere. */
export function FaqsView() {
  const queryClient = useQueryClient();
  const faqs = useQuery(faqsQuery());
  const categories = useQuery(categoriesQuery());
  useLive([{ collection: "faqs" }, { collection: "faq_categories" }], (e) =>
    queryClient.invalidateQueries({
      queryKey: e.record.collectionName === "faqs" ? FAQS_KEY : CATEGORIES_KEY,
    }),
  );

  if (faqs.isError || categories.isError)
    return (
      <p role="alert" className="text-lg">
        {t("faqAdmin.loadError")}
      </p>
    );
  if (!faqs.data || !categories.data)
    return (
      <p role="status" className="text-lg">
        {t("faqAdmin.loading")}
      </p>
    );
  const groups = groupFaqs(categories.data, faqs.data, false);
  const last = categories.data.at(-1);

  return (
    <div className="flex flex-col gap-14">
      <div className="flex flex-wrap gap-3">
        <Button asChild variant="secondary" size="lg" className="text-base">
          <Link href="/plataforma/preguntas/new">
            <PlusIcon aria-hidden />
            {t("faqAdmin.new")}
          </Link>
        </Button>
        <Button asChild variant="outline" size="lg" className="text-base">
          <Link href="/preguntas-frecuentes">
            <ExternalLinkIcon aria-hidden />
            {t("faqAdmin.viewPage")}
          </Link>
        </Button>
      </div>
      {groups.map(({ category, faqs }) => (
        <section key={category.id} aria-labelledby={`faqs-${category.id}`} className="flex flex-col gap-2">
          <h2 id={`faqs-${category.id}`} className="font-titulo text-2xl font-bold text-cafe">
            {category.name}
          </h2>
          {faqs.length ? (
            <ul className="flex flex-col border-t">
              {faqs.map((faq) => (
                <FaqItem key={faq.id} faq={faq} />
              ))}
            </ul>
          ) : (
            <p className="text-lg text-muted-foreground">{t("faqAdmin.empty")}</p>
          )}
        </section>
      ))}
      <section aria-labelledby="faq-categories" className="flex flex-col gap-2">
        <h2 id="faq-categories" className="font-titulo text-2xl font-bold text-cafe">
          {t("faqAdmin.categories")}
        </h2>
        <p className="text-lg">{t("faqAdmin.categoriesIntro")}</p>
        <div className="flex flex-col border-t">
          {categories.data.map((c) => (
            <CategoryForm key={c.id} category={c} />
          ))}
          <CategoryForm key="new" nextOrder={last ? last.order + 1 : 0} />
        </div>
      </section>
    </div>
  );
}
