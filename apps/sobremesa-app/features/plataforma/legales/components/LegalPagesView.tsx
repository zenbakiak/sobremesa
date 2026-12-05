"use client";

import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLinkIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { useLive } from "@/lib/live";
import { LEGAL_KEY, legalPagesQuery } from "../queries";

/** /plataforma/legales: the legal pages, each with its address, the way to edit it and to see it. Refreshes itself
 *  when one changes elsewhere. */
export function LegalPagesView() {
  const queryClient = useQueryClient();
  const pages = useQuery(legalPagesQuery());
  useLive([{ collection: "legal_pages" }], () => queryClient.invalidateQueries({ queryKey: LEGAL_KEY }));

  if (pages.isError)
    return (
      <p role="alert" className="text-lg">
        {t("legalAdmin.loadError")}
      </p>
    );
  if (!pages.data)
    return (
      <p role="status" className="text-lg">
        {t("legalAdmin.loading")}
      </p>
    );

  return (
    <ul className="flex flex-col border-t">
      {pages.data.map((page) => (
        <li key={page.id} className="flex flex-col gap-4 border-b py-5 sm:flex-row sm:items-center">
          <div className="flex flex-1 flex-col gap-1">
            <h2 className="text-lg font-semibold">{page.title}</h2>
            <p className="text-base text-muted-foreground">/{page.slug}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="secondary">
              <Link
                href={`/plataforma/legales/${page.id}/editar`}
                aria-label={t("legalAdmin.editOf", { title: page.title })}
              >
                {t("legalAdmin.edit")}
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={`/${page.slug}`} aria-label={t("legalAdmin.viewOf", { title: page.title })}>
                <ExternalLinkIcon aria-hidden />
                {t("legalAdmin.view")}
              </Link>
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
