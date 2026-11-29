import type { Metadata } from "next";
import { AccountPage } from "@/features/cuenta/components/AccountPage";
import { SavedView } from "@/features/plataforma/guardados/components/SavedView";
import { parseSavedParams } from "@/features/plataforma/guardados/params";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("saved.title") };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function SavedPage({ searchParams }: Props) {
  return (
    <AccountPage title={t("saved.title")}>
      <SavedView state={parseSavedParams(await searchParams)} />
    </AccountPage>
  );
}
