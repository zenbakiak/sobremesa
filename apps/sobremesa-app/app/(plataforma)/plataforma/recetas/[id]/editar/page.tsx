import type { Metadata } from "next";
import { AccountPage } from "@/features/cuenta/components/AccountPage";
import { EditorHeading } from "@/features/plataforma/editor/components/EditorHeading";
import { RecipeEditor } from "@/features/plataforma/editor/components/RecipeEditor";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("recipeForm.editTitle") };

export default async function EditRecipePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <AccountPage title={<EditorHeading messages="recipeForm" />}>
      <RecipeEditor id={id} />
    </AccountPage>
  );
}
