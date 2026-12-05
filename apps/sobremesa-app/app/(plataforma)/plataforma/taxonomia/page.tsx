import { AccountPage } from "@/features/cuenta/components/AccountPage";
import { TaxonomyAdmin } from "@/features/plataforma/taxonomia/components/TaxonomyAdmin";
import { t } from "@/lib/i18n";

export default function TaxonomyAdminPage() {
  return (
    <AccountPage title={t("taxonomyAdmin.title")} intro={t("taxonomyAdmin.intro")}>
      <TaxonomyAdmin />
    </AccountPage>
  );
}
