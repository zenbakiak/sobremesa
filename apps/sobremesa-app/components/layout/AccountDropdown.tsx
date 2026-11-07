"use client";

import Link from "next/link";
import { LogOutIcon, SettingsIcon, UserIcon } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { t } from "@/lib/i18n";
import { useSignOut } from "@/lib/session";
import { accountLinks } from "@/lib/site-config";
import { cn } from "@/lib/utils";

const item =
  "gap-3 px-3 py-2.5 text-lg font-semibold [&_svg:not([class*='size-'])]:size-6 [&_svg]:text-foreground";

/** Desktop account menu: welcome, name, Mi perfil, Configuración and Cerrar sesión. */
export function AccountDropdown({ name, className }: { name: string; className?: string }) {
  const signOut = useSignOut();
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger aria-label={t("account.menu")} className={cn("rounded-sm", className)}>
        <UserIcon aria-hidden className="size-8" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72 font-cuenta">
        <DropdownMenuLabel className="flex flex-col gap-1 px-3 py-2 font-normal">
          <span className="text-base">{t("account.welcome")}</span>
          <span className="text-lg font-semibold break-words">{name}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className={item}>
          <Link href={accountLinks.profile.href}>
            <UserIcon aria-hidden />
            {t(accountLinks.profile.label)}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className={item}>
          <Link href={accountLinks.settings.href}>
            <SettingsIcon aria-hidden />
            {t(accountLinks.settings.label)}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem className={item} onSelect={signOut}>
          <LogOutIcon aria-hidden />
          {t("account.signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
