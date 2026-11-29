import type { Metadata } from "next";
import { AccountPage } from "@/features/cuenta/components/AccountPage";
import { RecoverForm } from "@/features/cuenta/components/RecoverForm";
import { t } from "@/lib/i18n";

export const metadata: Metadata = {
  title: t("recover.title"),
  description: t("recover.intro"),
  robots: { index: false, follow: true },
};

export default function RecoverPage() {
  return (
    <AccountPage title={t("recover.title")} intro={t("recover.intro")} narrow>
      <RecoverForm />
    </AccountPage>
  );
}
