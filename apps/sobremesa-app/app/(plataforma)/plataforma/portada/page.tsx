import { AccountPage } from "@/features/cuenta/components/AccountPage";
import { SlidesView } from "@/features/plataforma/portada/components/SlidesView";
import { t } from "@/lib/i18n";

export default function HeroSlidesPage() {
  return (
    <AccountPage title={t("heroSlides.title")} intro={t("heroSlides.intro")}>
      <SlidesView />
    </AccountPage>
  );
}
