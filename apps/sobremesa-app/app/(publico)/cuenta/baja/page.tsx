import type { Metadata } from "next";
import { AccountPage } from "@/features/cuenta/components/AccountPage";
import { DeleteAccountConfirm } from "@/features/cuenta/components/DeleteAccountConfirm";
import { t } from "@/lib/i18n";

// The link of the "¿Te vas?" mail (PRD-20). Public, not under (cuenta): it works without a session, on any device.
export const metadata: Metadata = {
  title: t("accountDelete.title"),
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<{ token?: string | string[] }> };

export default async function DeleteAccountPage({ searchParams }: Props) {
  const { token } = await searchParams;
  return (
    <AccountPage title={t("accountDelete.title")} narrow>
      <DeleteAccountConfirm token={typeof token === "string" ? token : ""} />
    </AccountPage>
  );
}
