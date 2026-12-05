"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { reportError } from "@/lib/analytics";
import { t } from "@/lib/i18n";

/** What app/global-error.tsx shows when the root layout itself fails: the error goes to PostHog (when it is on and
 *  had loaded) and the person can try again. */
export function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => reportError(error), [error]);

  return (
    <main className="contenedor flex flex-col items-start gap-6 pt-12 pb-20">
      <title>{t("globalError.metaTitle")}</title>
      <h1 className="font-titulo text-titulo-seccion font-bold text-cafe">{t("globalError.title")}</h1>
      <p className="text-lg italic">{t("globalError.text")}</p>
      <Button size="lg" onClick={retry}>
        {t("globalError.retry")}
      </Button>
    </main>
  );
}
