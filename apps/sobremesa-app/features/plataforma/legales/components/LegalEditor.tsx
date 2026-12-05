"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ClientResponseError } from "pocketbase";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { legalPageQuery } from "../queries";
import { LegalForm } from "./LegalForm";

/** /plataforma/legales/[id]/editar: loads the page, then renders the form once with it. */
export function LegalEditor({ id }: { id: string }) {
  const page = useQuery(legalPageQuery(id));

  if (page.isError) {
    const missing = page.error instanceof ClientResponseError && page.error.status === 404;
    return (
      <div className="flex flex-col items-start gap-4">
        <p role="alert" className="text-lg">
          {t(missing ? "legalAdmin.notFound" : "legalAdmin.loadError")}
        </p>
        <Button asChild variant="outline">
          <Link href="/plataforma/legales">{t("legalAdmin.back")}</Link>
        </Button>
      </div>
    );
  }
  // Not a cached copy: the form takes its values only once.
  if (!page.isFetchedAfterMount || !page.data)
    return (
      <p role="status" className="text-lg">
        {t("legalAdmin.loading")}
      </p>
    );
  return <LegalForm key={id} page={page.data} />;
}
