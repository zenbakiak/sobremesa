import { AccountPage } from "@/features/cuenta/components/AccountPage";
import { LegalPagesView } from "@/features/plataforma/legales/components/LegalPagesView";
import { t } from "@/lib/i18n";

export default function LegalAdminPage() {
  return (
    <AccountPage title={t("legalAdmin.title")} intro={t("legalAdmin.intro")}>
      <LegalPagesView />
    </AccountPage>
  );
}
