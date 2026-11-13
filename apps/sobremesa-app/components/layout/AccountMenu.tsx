"use client";

import Link from "next/link";
import { UserIcon } from "lucide-react";
import { t } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { AccountSheet } from "./AccountSheet";

/** Account button of the header: for visitors, an icon-only "Entrar" link (the text is for screen readers); for a
 *  signed-in person, their menu (Figma 357:3947) in a side sheet at every width, like the site menu. The server
 *  can't know the session, so until the browser reads it the slot stays empty (no flash of "Entrar" for someone
 *  signed in). */
export function AccountMenu() {
  const session = useSession();
  if (session === undefined) return <span aria-hidden className="size-8" />;
  if (!session)
    return (
      <Link href="/entrar" className="inline-flex items-center rounded-sm">
        <UserIcon aria-hidden className="size-8" />
        <span className="sr-only">{t("nav.signIn")}</span>
      </Link>
    );
  return <AccountSheet name={session.name} role={session.role} />;
}
