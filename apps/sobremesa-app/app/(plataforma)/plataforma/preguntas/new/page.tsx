import type { Metadata } from "next";
import { AccountPage } from "@/features/cuenta/components/AccountPage";
import { FaqEditor } from "@/features/plataforma/preguntas/components/FaqEditor";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("faqAdmin.new") };

export default function NewFaqPage() {
  return (
    <AccountPage title={t("faqAdmin.new")}>
      <FaqEditor />
    </AccountPage>
  );
}
