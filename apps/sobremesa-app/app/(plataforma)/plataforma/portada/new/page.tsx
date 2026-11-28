import type { Metadata } from "next";
import { AccountPage } from "@/features/cuenta/components/AccountPage";
import { SlideEditor } from "@/features/plataforma/portada/components/SlideEditor";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("heroSlides.new") };

export default function NewHeroSlidePage() {
  return (
    <AccountPage title={t("heroSlides.new")}>
      <SlideEditor />
    </AccountPage>
  );
}
