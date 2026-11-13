import type { Metadata } from "next";
import { AccountPage } from "@/features/cuenta/components/AccountPage";
import { MyListView } from "@/features/plataforma/components/MyListView";
import { RECIPES } from "@/features/plataforma/kinds";
import { parseListParams } from "@/features/plataforma/params";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("myRecipes.title") };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function MyRecipesPage({ searchParams }: Props) {
  return (
    <AccountPage title={t("myRecipes.title")}>
      <MyListView kind={RECIPES} state={parseListParams(await searchParams)} />
    </AccountPage>
  );
}
