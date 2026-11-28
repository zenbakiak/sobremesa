"use client";

import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";

/** Shown instead of overwriting the slide form when the slide changed elsewhere while it has unsaved changes. */
export function StaleSlide() {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-4 rounded-md border bg-muted px-4 py-3 text-base"
    >
      <p className="flex-1">{t("heroSlides.stale")}</p>
      <Button type="button" variant="outline" onClick={() => window.location.reload()}>
        {t("form.reload")}
      </Button>
    </div>
  );
}
