"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ClientResponseError } from "pocketbase";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { categoriesQuery, faqQuery, faqsQuery } from "../queries";
import { FaqForm } from "./FaqForm";

/** /plataforma/preguntas/new (no `id`): the form of a new question, in the first category after its last question.
 *  /plataforma/preguntas/[id]/editar: loads the question, then renders the form once with it. */
export function FaqEditor({ id }: { id?: string }) {
  const faq = useQuery({ ...faqQuery(id ?? ""), enabled: !!id });
  const faqs = useQuery({ ...faqsQuery(), enabled: !id });
  const categories = useQuery(categoriesQuery());

  if (faq.isError || faqs.isError || categories.isError) {
    const missing = faq.error instanceof ClientResponseError && faq.error.status === 404;
    return (
      <div className="flex flex-col items-start gap-4">
        <p role="alert" className="text-lg">
          {t(missing ? "faqAdmin.notFound" : "faqAdmin.loadError")}
        </p>
        <Button asChild variant="outline">
          <Link href="/plataforma/preguntas">{t("faqAdmin.back")}</Link>
        </Button>
      </div>
    );
  }
  // Not a cached copy: the form takes its values only once.
  if ((id ? !faq.isFetchedAfterMount : !faqs.data) || !categories.data)
    return (
      <p role="status" className="text-lg">
        {t("faqAdmin.loading")}
      </p>
    );
  const first = categories.data[0]?.id ?? "";
  const last = faqs.data?.filter((f) => f.category === first).at(-1);
  return (
    <FaqForm
      key={id ?? "new"}
      faq={faq.data}
      categories={categories.data}
      category={first}
      nextOrder={last ? last.order + 1 : 0}
    />
  );
}
