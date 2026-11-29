import { AccountPage } from "@/features/cuenta/components/AccountPage";
import { FaqsView } from "@/features/plataforma/preguntas/components/FaqsView";
import { t } from "@/lib/i18n";

export default function FaqAdminPage() {
  return (
    <AccountPage title={t("faqAdmin.title")} intro={t("faqAdmin.intro")}>
      <FaqsView />
    </AccountPage>
  );
}
