"use client";

import { SlidersHorizontalIcon } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { buttonVariants } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** On phones the filters live in a side sheet behind a "Filtrar" button; `children` is the filter form. */
export function FilterSheet({ count, children }: { count: number; children: React.ReactNode }) {
  return (
    <Sheet>
      <SheetTrigger className={cn(buttonVariants({ variant: "outline", size: "lg" }), "text-lg")}>
        <SlidersHorizontalIcon aria-hidden />
        {count > 0 ? t("recipes.filtersButtonCount", { n: count }) : t("recipes.filtersButton")}
      </SheetTrigger>
      <SheetContent side="left" aria-describedby={undefined} className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="font-titulo text-2xl text-cafe italic">{t("recipes.filters")}</SheetTitle>
        </SheetHeader>
        <div className="px-4 pb-6">{children}</div>
      </SheetContent>
    </Sheet>
  );
}
