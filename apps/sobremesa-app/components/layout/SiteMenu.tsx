"use client";

import Link from "next/link";
import { MenuIcon } from "lucide-react";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { t } from "@/lib/i18n";
import { menuLinks } from "@/lib/site-config";

/** Hamburger button that opens the full site navigation in a side sheet. */
export function SiteMenu() {
  return (
    <Sheet>
      <SheetTrigger aria-label={t("nav.menu")} className="rounded-sm">
        <MenuIcon className="size-8" aria-hidden />
      </SheetTrigger>
      <SheetContent aria-describedby={undefined}>
        <SheetHeader>
          <SheetTitle className="font-logo text-logo font-normal">{t("nav.menuTitle")}</SheetTitle>
        </SheetHeader>
        <nav aria-label={t("nav.menuTitle")}>
          <ul className="flex flex-col gap-4 px-4">
            {menuLinks.map((l) => (
              <li key={l.href}>
                <SheetClose asChild>
                  <Link href={l.href} className="text-2xl font-medium italic hover:underline">
                    {t(l.label)}
                  </Link>
                </SheetClose>
              </li>
            ))}
          </ul>
        </nav>
      </SheetContent>
    </Sheet>
  );
}
