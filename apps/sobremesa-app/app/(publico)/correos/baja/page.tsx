import type { Metadata } from "next";
import { AccountPage } from "@/features/cuenta/components/AccountPage";
import { UnsubscribeResult } from "@/features/cuenta/components/UnsubscribeResult";
import { t } from "@/lib/i18n";

// Where the unsubscribe link of the notification mails lands (the server turns them off and redirects here, PRD-20).
export const metadata: Metadata = { title: t("unsubscribe.title"), robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ estado?: string | string[] }> };

export default async function UnsubscribePage({ searchParams }: Props) {
  const { estado } = await searchParams;
  return (
    <AccountPage title={t("unsubscribe.title")} narrow>
      <UnsubscribeResult ok={estado === "ok"} />
    </AccountPage>
  );
}
