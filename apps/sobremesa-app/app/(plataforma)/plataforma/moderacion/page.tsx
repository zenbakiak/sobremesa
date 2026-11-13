import { AccountPage } from "@/features/cuenta/components/AccountPage";
import { ModerationQueue } from "@/features/plataforma/moderacion/components/ModerationQueue";
import { parseListParams } from "@/features/plataforma/params";
import { t } from "@/lib/i18n";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function ModerationRecipesPage({ searchParams }: Props) {
  return (
    <AccountPage title={t("moderation.title")}>
      <ModerationQueue kind="recipes" state={parseListParams(await searchParams)} />
    </AccountPage>
  );
}
