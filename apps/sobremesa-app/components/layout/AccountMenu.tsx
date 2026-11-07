"use client";

import Link from "next/link";
import { UserIcon } from "lucide-react";
import { t } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { AccountDropdown } from "./AccountDropdown";
import { AccountSheet } from "./AccountSheet";

/** Account button of the header: "Entrar" for visitors; for a signed-in person, their menu (Figma 357:3947) as a
 *  dropdown on desktop and a side sheet on phones. The server can't know the session, so until the browser reads it
 *  the slot stays empty (no flash of "Entrar" for someone signed in). */
export function AccountMenu() {
  const session = useSession();
  if (session === undefined) return <span aria-hidden className="size-8" />;
  if (!session)
    return (
      <Link href="/entrar" className="inline-flex items-center gap-2 rounded-sm text-2xl font-medium italic">
        <UserIcon aria-hidden className="size-8" />
        <span className="sr-only md:not-sr-only">{t("nav.signIn")}</span>
      </Link>
    );
  return (
    <>
      <AccountDropdown name={session.name} className="hidden md:inline-flex" />
      <AccountSheet name={session.name} className="md:hidden" />
    </>
  );
}
