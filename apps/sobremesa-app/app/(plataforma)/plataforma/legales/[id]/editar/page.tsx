import type { Metadata } from "next";
import { AccountPage } from "@/features/cuenta/components/AccountPage";
import { LegalEditor } from "@/features/plataforma/legales/components/LegalEditor";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("legalAdmin.editTitle") };

export default async function EditLegalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <AccountPage title={t("legalAdmin.editTitle")}>
      <LegalEditor id={id} />
    </AccountPage>
  );
}
