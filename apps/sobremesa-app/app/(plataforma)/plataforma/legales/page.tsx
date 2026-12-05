import { AccountPage } from "@/features/cuenta/components/AccountPage";
import { BackToConfig } from "@/features/plataforma/configuracion/components/BackToConfig";
import { LegalPagesView } from "@/features/plataforma/legales/components/LegalPagesView";
import { t } from "@/lib/i18n";

export default function LegalAdminPage() {
  return (
    <AccountPage back={<BackToConfig />} title={t("legalAdmin.title")} intro={t("legalAdmin.intro")}>
      <LegalPagesView />
    </AccountPage>
  );
}
