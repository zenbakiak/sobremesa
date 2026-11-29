import type { Metadata } from "next";
import { AccountPage } from "@/features/cuenta/components/AccountPage";
import { ResetForm } from "@/features/cuenta/components/ResetForm";
import { t } from "@/lib/i18n";

// The link of the "¿Olvidaste tu contraseña?" mail (PRD-20). It carries a token: never indexed nor followed.
export const metadata: Metadata = { title: t("reset.title"), robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ token?: string | string[] }> };

export default async function ResetPage({ searchParams }: Props) {
  const { token } = await searchParams;
  return (
    <AccountPage title={t("reset.title")} intro={t("reset.intro")} narrow>
      <ResetForm token={typeof token === "string" ? token : ""} />
    </AccountPage>
  );
}
