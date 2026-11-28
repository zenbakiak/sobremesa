"use client";

import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";

/** Shown instead of overwriting a form when its record changed elsewhere while it has unsaved changes. */
export function StaleNotice({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-4 rounded-md border bg-muted px-4 py-3 text-base"
    >
      <p className="flex-1">{message}</p>
      <Button type="button" variant="outline" onClick={() => window.location.reload()}>
        {t("form.reload")}
      </Button>
    </div>
  );
}
