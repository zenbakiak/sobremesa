import { AccountPage } from "@/features/cuenta/components/AccountPage";
import { BackToConfig } from "@/features/plataforma/configuracion/components/BackToConfig";
import { TaxonomyAdmin } from "@/features/plataforma/taxonomia/components/TaxonomyAdmin";
import { t } from "@/lib/i18n";

export default function TaxonomyAdminPage() {
  return (
    <AccountPage back={<BackToConfig />} title={t("taxonomyAdmin.title")} intro={t("taxonomyAdmin.intro")}>
      <TaxonomyAdmin />
    </AccountPage>
  );
}
