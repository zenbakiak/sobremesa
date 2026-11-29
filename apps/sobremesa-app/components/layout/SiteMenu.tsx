"use client";

import { useRef } from "react";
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

/** Hamburger button, below `lg` only (from there the header shows the links), that opens the full site navigation in
 *  a side sheet. Closing it gives focus back to the button, except after a link to a section (`#contacto`): the
 *  button sits at the top of the page and focusing it would scroll back up, undoing the jump; focus goes to the
 *  section instead. */
export function SiteMenu() {
  const section = useRef<string | null>(null);
  const onCloseAutoFocus = (e: Event) => {
    const id = section.current;
    section.current = null;
    if (!id) return;
    e.preventDefault();
    document.getElementById(id)?.focus({ preventScroll: true });
  };
  return (
    <Sheet>
      <SheetTrigger aria-label={t("nav.menu")} className="rounded-sm lg:hidden">
        <MenuIcon className="size-8" aria-hidden />
      </SheetTrigger>
      <SheetContent aria-describedby={undefined} onCloseAutoFocus={onCloseAutoFocus}>
        <SheetHeader>
          <SheetTitle className="font-logo text-logo font-normal">{t("nav.menuTitle")}</SheetTitle>
        </SheetHeader>
        <nav aria-label={t("nav.menuTitle")}>
          <ul className="flex flex-col gap-4 px-4">
            {menuLinks.map((l) => (
              <li key={l.href}>
                <SheetClose asChild>
                  <Link
                    href={l.href}
                    onClick={() => (section.current = l.href.split("#")[1] ?? null)}
                    className="text-2xl font-medium italic hover:underline"
                  >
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
