import { AccountPage } from "@/features/cuenta/components/AccountPage";
import { BackToConfig } from "@/features/plataforma/configuracion/components/BackToConfig";
import { MailSettingsView } from "@/features/plataforma/correos/components/MailSettingsView";
import { t } from "@/lib/i18n";

export default function MailAdminPage() {
  return (
    <AccountPage back={<BackToConfig />} title={t("mailAdmin.title")} intro={t("mailAdmin.intro")}>
      <MailSettingsView />
    </AccountPage>
  );
}
