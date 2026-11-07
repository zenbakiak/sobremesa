"use client";

import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";

/** Shown instead of overwriting a form with unsaved changes when its record changed on the server. */
export function StaleNotice() {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-4 rounded-md border bg-muted px-4 py-3 text-base"
    >
      <p className="flex-1">{t("form.stale")}</p>
      <Button type="button" variant="outline" onClick={() => window.location.reload()}>
        {t("form.reload")}
      </Button>
    </div>
  );
}
