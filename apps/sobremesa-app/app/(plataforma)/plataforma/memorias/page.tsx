import type { Metadata } from "next";
import { AccountPage } from "@/features/cuenta/components/AccountPage";
import { MyListView } from "@/features/plataforma/components/MyListView";
import { MEMORIES } from "@/features/plataforma/kinds";
import { parseListParams } from "@/features/plataforma/params";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("myMemories.title") };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function MyMemoriesPage({ searchParams }: Props) {
  return (
    <AccountPage title={t("myMemories.title")}>
      <MyListView kind={MEMORIES} state={parseListParams(await searchParams)} />
    </AccountPage>
  );
}
