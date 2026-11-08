"use client";

import Link from "next/link";
import { LogOutIcon, SettingsIcon, UserIcon } from "lucide-react";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { t } from "@/lib/i18n";
import { useSignOut } from "@/lib/session";
import { accountLinks } from "@/lib/site-config";
import { cn } from "@/lib/utils";

const option = "flex items-center gap-4 rounded-sm text-left text-2xl font-semibold [&_svg]:shrink-0";

/** Account menu (Figma 357:3947): a side sheet, on phones and desktop alike, with the welcome, the name and the
 *  options between rules. */
export function AccountSheet({ name, className }: { name: string; className?: string }) {
  const signOut = useSignOut();
  return (
    <Sheet>
      <SheetTrigger aria-label={t("account.menu")} className={cn("rounded-sm", className)}>
        <UserIcon aria-hidden className="size-8" />
      </SheetTrigger>
      <SheetContent aria-describedby={undefined} className="gap-0 font-cuenta">
        <SheetHeader className="border-b border-foreground/60 px-6 py-6">
          <SheetTitle className="text-2xl">{t("account.menu")}</SheetTitle>
        </SheetHeader>
        <div className="flex flex-col gap-1 px-6 pt-8 pb-6">
          <p className="text-xl">{t("account.welcome")}</p>
          <p className="text-2xl font-semibold break-words">{name}</p>
        </div>
        <ul className="mx-4 flex flex-col border-b border-foreground/60 px-2 [&>li]:py-8">
          <li className="border-b border-foreground/60">
            <SheetClose asChild>
              <Link href={accountLinks.profile.href} className={option}>
                <UserIcon aria-hidden className="size-8" />
                {t(accountLinks.profile.label)}
              </Link>
            </SheetClose>
          </li>
          <li className="flex flex-col gap-8">
            <SheetClose asChild>
              <Link href={accountLinks.settings.href} className={option}>
                <SettingsIcon aria-hidden className="size-8" />
                {t(accountLinks.settings.label)}
              </Link>
            </SheetClose>
            <SheetClose asChild>
              <button type="button" onClick={signOut} className={option}>
                <LogOutIcon aria-hidden className="size-8" />
                {t("account.signOut")}
              </button>
            </SheetClose>
          </li>
        </ul>
      </SheetContent>
    </Sheet>
  );
}
