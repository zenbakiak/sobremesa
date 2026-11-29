import type { Metadata } from "next";
import { AccountPage } from "@/features/cuenta/components/AccountPage";
import { SignInForm } from "@/features/cuenta/components/SignInForm";
import { safeNext } from "@/features/cuenta/next";
import { t } from "@/lib/i18n";

export const metadata: Metadata = {
  title: t("auth.signInTitle"),
  description: t("auth.signInIntro"),
  robots: { index: false, follow: true },
};

type Props = { searchParams: Promise<{ next?: string | string[]; restablecida?: string | string[] }> };

export default async function SignInPage({ searchParams }: Props) {
  const { next, restablecida } = await searchParams;
  return (
    <AccountPage title={t("auth.signInTitle")} intro={t("auth.signInIntro")} narrow>
      <SignInForm next={safeNext(next)} reset={restablecida === "1"} />
    </AccountPage>
  );
}
