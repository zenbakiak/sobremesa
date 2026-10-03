"use client";

import Link from "next/link";
import type { User } from "@sobremesa/shared";
import { isEditor, useUser } from "@/lib/auth";
import { t } from "@/lib/i18n";

/** Client-side gate for private pages. The real enforcement is PocketBase's API rules. */
export default function RequireUser({ role, children }: { role?: "editor" | "admin"; children: (user: User) => React.ReactNode }) {
  const user = useUser();
  if (user === undefined) return <p className="muted">{t("common.loading")}</p>;
  if (!user) return <p>{t("auth.required")} <Link href="/entrar">{t("nav.login")}</Link></p>;
  if ((role === "editor" && !isEditor(user)) || (role === "admin" && user.role !== "admin")) return <p>{t("common.forbidden")}</p>;
  return <>{children(user)}</>;
}
