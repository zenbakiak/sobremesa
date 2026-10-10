import { ogCard } from "@/lib/og-card";
import { getRecipe, recipeDescription, truncate } from "@/lib/recipes";
import { label, t } from "@/lib/i18n";

// GET /recetas/:slug/og: share card for a published recipe without a cover photo.
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const r = await getRecipe((await params).slug);
  if (!r) return new Response("Not found", { status: 404 });
  const minutes = (r.prep_minutes || 0) + (r.cook_minutes || 0);
  const season = r.expand?.terms?.find((x) => x.expand?.taxonomy?.key === "season" && x.key !== "year_round");
  return ogCard({
    kicker: t("og.recipe"),
    title: truncate(r.title, 70),
    subtitle: truncate(recipeDescription(r), 110),
    meta: [
      minutes > 0 ? t("og.minutes", { n: minutes }) : "",
      r.servings > 0 ? t("og.servings", { n: r.servings }) : "",
      season ? label(season.name) : "",
    ].filter(Boolean),
  });
}
