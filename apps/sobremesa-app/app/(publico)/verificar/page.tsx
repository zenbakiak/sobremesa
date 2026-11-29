import type { Metadata } from "next";
import { AccountPage } from "@/features/cuenta/components/AccountPage";
import { VerifyEmail } from "@/features/cuenta/components/VerifyEmail";
import { t } from "@/lib/i18n";

// The link of the verification mail (PRD-20). It carries a token: never indexed nor followed.
export const metadata: Metadata = { title: t("verify.title"), robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ token?: string | string[] }> };

export default async function VerifyPage({ searchParams }: Props) {
  const { token } = await searchParams;
  return (
    <AccountPage title={t("verify.title")} narrow>
      <VerifyEmail token={typeof token === "string" ? token : ""} />
    </AccountPage>
  );
}
