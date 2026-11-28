import type { Metadata } from "next";
import { AccountPage } from "@/features/cuenta/components/AccountPage";
import { FaqEditor } from "@/features/plataforma/preguntas/components/FaqEditor";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("faqAdmin.editTitle") };

export default async function EditFaqPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <AccountPage title={t("faqAdmin.editTitle")}>
      <FaqEditor id={id} />
    </AccountPage>
  );
}
