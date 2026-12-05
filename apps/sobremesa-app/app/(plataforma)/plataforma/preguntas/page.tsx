import { AccountPage } from "@/features/cuenta/components/AccountPage";
import { BackToConfig } from "@/features/plataforma/configuracion/components/BackToConfig";
import { FaqsView } from "@/features/plataforma/preguntas/components/FaqsView";
import { t } from "@/lib/i18n";

export default function FaqAdminPage() {
  return (
    <AccountPage back={<BackToConfig />} title={t("faqAdmin.title")} intro={t("faqAdmin.intro")}>
      <FaqsView />
    </AccountPage>
  );
}
