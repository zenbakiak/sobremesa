"use client";

import { PrinterIcon } from "lucide-react";
import { t } from "@/lib/i18n";

/** "Imprimir receta", beside the recipe's ♥ and Guardar and in their style: opens the browser's print dialog, where
 *  the page's print styles (app/globals.css) leave only the recipe. */
export function PrintButton() {
  return (
    <button
      type="button"
      aria-label={t("recipe.print")}
      onClick={() => window.print()}
      className="inline-flex size-12 items-center justify-center rounded-full border border-cafe text-cafe transition-colors hover:bg-muted"
    >
      <PrinterIcon aria-hidden className="size-6" />
    </button>
  );
}
