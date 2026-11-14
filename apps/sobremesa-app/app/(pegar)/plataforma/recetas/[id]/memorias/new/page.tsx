import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PasteEditor } from "@/features/plataforma/pegar/components/PasteEditor";
import { PastePage } from "@/features/plataforma/pegar/components/PastePage";
import { getAlbumRecipe } from "@/features/plataforma/pegar/recipe";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("pegarRecuerdo.title") };

// The segment is `[id]` because it sits beside /plataforma/recetas/[id]/editar (Next.js wants one name per level);
// here it holds the recipe's slug.
export default async function NewMemoryPage({ params }: { params: Promise<{ id: string }> }) {
  const recipe = await getAlbumRecipe((await params).id);
  if (!recipe) notFound();
  return (
    <PastePage recipe={recipe} title={t("pegarRecuerdo.title")}>
      <PasteEditor recipe={recipe} />
    </PastePage>
  );
}
