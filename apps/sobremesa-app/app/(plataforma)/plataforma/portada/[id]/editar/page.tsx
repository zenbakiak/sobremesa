import type { Metadata } from "next";
import { AccountPage } from "@/features/cuenta/components/AccountPage";
import { SlideEditor } from "@/features/plataforma/portada/components/SlideEditor";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("heroSlides.editTitle") };

export default async function EditHeroSlidePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <AccountPage title={t("heroSlides.editTitle")}>
      <SlideEditor id={id} />
    </AccountPage>
  );
}
