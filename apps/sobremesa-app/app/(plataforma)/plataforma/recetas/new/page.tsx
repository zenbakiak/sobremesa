import type { Metadata } from "next";
import { RecipeEditor } from "@/features/plataforma/editor/components/RecipeEditor";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("recipeForm.newTitle") };

// Not under AccountPage: the editor brings its own illustrated header, edge to edge (PRD-15).
export default function NewRecipePage() {
  return <RecipeEditor />;
}
