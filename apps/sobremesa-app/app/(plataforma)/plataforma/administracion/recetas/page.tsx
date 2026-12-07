import type { Metadata } from "next";
import { AccountPage } from "@/features/cuenta/components/AccountPage";
import { RecipesAdmin } from "@/features/plataforma/administracion/components/RecipesAdmin";
import { BackToConfig } from "@/features/plataforma/configuracion/components/BackToConfig";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("admin.recipes.title") };

export default function AdminRecipesPage() {
  return (
    <AccountPage title={t("admin.recipes.title")} intro={t("admin.recipes.intro")} back={<BackToConfig />}>
      <RecipesAdmin />
    </AccountPage>
  );
}
