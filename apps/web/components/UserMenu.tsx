"use client";

import Link from "next/link";
import { pb } from "@/lib/pb";
import { isEditor, useUser } from "@/lib/auth";
import { t } from "@/lib/i18n";

export default function UserMenu() {
  const user = useUser();
  if (user === undefined) return null;
  if (!user) return <Link href="/entrar">{t("nav.login")}</Link>;
  return (
    <>
      <Link href="/mi-cocina">{t("nav.myKitchen")}</Link>
      <Link href="/mi-cocina/importar">{t("nav.import")}</Link>
      {isEditor(user) && <Link href="/revision">{t("nav.review")}</Link>}
      {isEditor(user) && <Link href="/admin/ingredientes">{t("nav.ingredients")}</Link>}
      {user.role === "admin" && <Link href="/admin/taxonomia">{t("nav.taxonomy")}</Link>}
      <button className="secondary" onClick={() => pb().authStore.clear()}>{t("nav.logout")}</button>
    </>
  );
}
