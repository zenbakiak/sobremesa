"use client";

import Link from "next/link";
import {
  BookHeartIcon,
  BookmarkIcon,
  BookOpenIcon,
  LogOutIcon,
  SettingsIcon,
  ShieldCheckIcon,
  UserIcon,
  UserRoundIcon,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@sobremesa/shared";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { t } from "@/lib/i18n";
import { canConfigure, canModerate } from "@/lib/roles";
import { useSignOut } from "@/lib/session";
import { accountLinks, type NavLink } from "@/lib/site-config";
import { cn } from "@/lib/utils";

const row =
  "flex min-h-15 w-full items-center gap-4 rounded-sm text-left font-serif text-xl font-bold hover:underline hover:underline-offset-4 [&_svg]:size-6 [&_svg]:shrink-0";
const groupLabel = "font-logo text-2xl leading-none tracking-widest text-cafe/80";

function Option({ link, Icon }: { link: NavLink; Icon: LucideIcon }) {
  return (
    <li className="border-b border-foreground">
      <SheetClose asChild>
        <Link href={link.href} className={row}>
          <Icon aria-hidden />
          {t(link.label)}
        </Link>
      </SheetClose>
    </li>
  );
}

/** "¡Hola, Marcela!" with the first word of the name; just "¡Hola!" without one. */
function greeting(name: string) {
  const first = name.trim().split(/\s+/)[0];
  return first ? t("account.greeting", { name: first }) : t("account.greetingNoName");
}

/** Account menu (PRD-24, docs/diseno/artefactos/prd-24/Cabecera.dc.html "Mi cuenta"): a side sheet, on phones and
 *  desktop alike, with the greeting, the person's own pages, the Administración group (moderation and the
 *  Configuración index) only for editors and admins, and signing out apart, in the muted accent. The admin pages
 *  themselves (Portada, Preguntas frecuentes…) live behind Configuración, never here. */
export function AccountSheet({ name, role, className }: { name: string; role: Role; className?: string }) {
  const signOut = useSignOut();
  const staff = canModerate(role) || canConfigure(role);
  return (
    <Sheet>
      <SheetTrigger aria-label={t("account.menu")} className={cn("rounded-sm", className)}>
        <UserIcon aria-hidden className="size-8" />
      </SheetTrigger>
      <SheetContent
        aria-describedby={undefined}
        className="gap-0 overflow-y-auto bg-papel px-6 pt-7 pb-9 text-cafe"
      >
        <SheetHeader className="p-0">
          <SheetTitle className={cn(groupLabel, "font-normal")}>{t("account.menu")}</SheetTitle>
        </SheetHeader>
        <p className="mt-2.5 mb-11 font-logo text-5xl leading-none break-words">{greeting(name)}</p>
        <nav aria-label={t("account.menu")} className="flex flex-col">
          <ul>
            <Option link={accountLinks.profile} Icon={UserRoundIcon} />
            <Option link={accountLinks.recipes} Icon={BookOpenIcon} />
            <Option link={accountLinks.memories} Icon={BookHeartIcon} />
            <Option link={accountLinks.saved} Icon={BookmarkIcon} />
          </ul>
          {staff && (
            <>
              <p id="account-admin" className={cn(groupLabel, "mt-9 mb-1")}>
                {t("account.admin")}
              </p>
              <ul aria-labelledby="account-admin">
                {canModerate(role) && <Option link={accountLinks.moderation} Icon={ShieldCheckIcon} />}
                {canConfigure(role) && <Option link={accountLinks.configuration} Icon={SettingsIcon} />}
              </ul>
            </>
          )}
          <SheetClose asChild>
            <button type="button" onClick={signOut} className={cn(row, "mt-7 cursor-pointer text-cafe/80")}>
              <LogOutIcon aria-hidden />
              {t("account.signOut")}
            </button>
          </SheetClose>
        </nav>
      </SheetContent>
    </Sheet>
  );
}
