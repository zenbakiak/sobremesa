import type { Metadata } from "next";
import { AccountPage } from "@/features/cuenta/components/AccountPage";
import { UsersAdmin } from "@/features/plataforma/administracion/components/UsersAdmin";
import { BackToConfig } from "@/features/plataforma/configuracion/components/BackToConfig";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("admin.users.title") };

export default function AdminUsersPage() {
  return (
    <AccountPage title={t("admin.users.title")} intro={t("admin.users.intro")} back={<BackToConfig />}>
      <UsersAdmin />
    </AccountPage>
  );
}
