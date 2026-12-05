"use client";

import Link from "next/link";
import {
  BookmarkIcon,
  BookOpenIcon,
  LogOutIcon,
  MailIcon,
  MessageCircleQuestionMarkIcon,
  NotebookPenIcon,
  PresentationIcon,
  ScaleIcon,
  SettingsIcon,
  TagsIcon,
  ShieldCheckIcon,
  UserIcon,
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
import { canAdmin, canModerate } from "@/lib/roles";
import { useSignOut } from "@/lib/session";
import { accountLinks, type NavLink } from "@/lib/site-config";
import { cn } from "@/lib/utils";

const option = "flex items-center gap-4 rounded-sm text-left text-2xl font-semibold [&_svg]:shrink-0";

function Option({ link, Icon }: { link: NavLink; Icon: LucideIcon }) {
  return (
    <SheetClose asChild>
      <Link href={link.href} className={option}>
        <Icon aria-hidden className="size-8" />
        {t(link.label)}
      </Link>
    </SheetClose>
  );
}

/** Account menu (Figma 357:3947, PRD-07): a side sheet, on phones and desktop alike, with the welcome, the name and
 *  the options between rules: the person's recipes, memories and saved things (plus moderation for editors and
 *  admins, and the home's hero, the FAQ, the legal pages and the mails for admins), the profile, then settings and signing out. */
export function AccountSheet({ name, role, className }: { name: string; role: Role; className?: string }) {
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
          <li className="flex flex-col gap-8 border-b border-foreground/60">
            <Option link={accountLinks.recipes} Icon={BookOpenIcon} />
            <Option link={accountLinks.memories} Icon={NotebookPenIcon} />
            <Option link={accountLinks.saved} Icon={BookmarkIcon} />
            {canModerate(role) && <Option link={accountLinks.moderation} Icon={ShieldCheckIcon} />}
            {canAdmin(role) && <Option link={accountLinks.heroSlides} Icon={PresentationIcon} />}
            {canAdmin(role) && <Option link={accountLinks.faqs} Icon={MessageCircleQuestionMarkIcon} />}
            {canAdmin(role) && <Option link={accountLinks.legal} Icon={ScaleIcon} />}
            {canAdmin(role) && <Option link={accountLinks.taxonomy} Icon={TagsIcon} />}
            {canAdmin(role) && <Option link={accountLinks.mail} Icon={MailIcon} />}
          </li>
          <li className="border-b border-foreground/60">
            <Option link={accountLinks.profile} Icon={UserIcon} />
          </li>
          <li className="flex flex-col gap-8">
            <Option link={accountLinks.settings} Icon={SettingsIcon} />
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
