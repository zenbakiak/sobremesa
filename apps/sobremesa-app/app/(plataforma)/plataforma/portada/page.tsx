import { AccountPage } from "@/features/cuenta/components/AccountPage";
import { BackToConfig } from "@/features/plataforma/configuracion/components/BackToConfig";
import { SlidesView } from "@/features/plataforma/portada/components/SlidesView";
import { t } from "@/lib/i18n";

export default function HeroSlidesPage() {
  return (
    <AccountPage back={<BackToConfig />} title={t("heroSlides.title")} intro={t("heroSlides.intro")}>
      <SlidesView />
    </AccountPage>
  );
}
