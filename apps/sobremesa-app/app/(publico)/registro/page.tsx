import type { Metadata } from "next";
import { AccountPage } from "@/features/cuenta/components/AccountPage";
import { SignUpForm } from "@/features/cuenta/components/SignUpForm";
import { safeNext } from "@/features/cuenta/next";
import { t } from "@/lib/i18n";

export const metadata: Metadata = {
  title: t("auth.signUpTitle"),
  description: t("auth.signUpIntro"),
  robots: { index: false, follow: true },
};

type Props = { searchParams: Promise<{ next?: string | string[] }> };

export default async function SignUpPage({ searchParams }: Props) {
  const { next } = await searchParams;
  return (
    <AccountPage title={t("auth.signUpTitle")} intro={t("auth.signUpIntro")} narrow>
      <SignUpForm next={safeNext(next)} />
    </AccountPage>
  );
}
