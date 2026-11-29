import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PasteEditor } from "@/features/plataforma/pegar/components/PasteEditor";
import { PastePage } from "@/features/plataforma/pegar/components/PastePage";
import { getAlbumRecipe } from "@/features/plataforma/pegar/recipe";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("pegarRecuerdo.editTitle") };

// `[id]` holds the recipe's slug (see ../../new/page.tsx); `[note]` is the memory's id.
export default async function EditMemoryPage({ params }: { params: Promise<{ id: string; note: string }> }) {
  const { id, note } = await params;
  const recipe = await getAlbumRecipe(id);
  if (!recipe) notFound();
  return (
    <PastePage recipe={recipe} title={t("pegarRecuerdo.editTitle")}>
      <PasteEditor recipe={recipe} noteId={note} />
    </PastePage>
  );
}
