import { t } from "@/lib/i18n";
import type { RecipeCardData } from "@/components/RecipeCard";
import { RecipeGrid } from "@/components/RecipeGrid";

/** Family versions of the same recipe (`variant_of`, both ways). Nothing when there are none. */
export function RecipeVariants({ variants }: { variants: RecipeCardData[] }) {
  if (variants.length === 0) return null;
  return (
    <section aria-labelledby="receta-variantes" className="flex flex-col gap-5">
      <h2 id="receta-variantes" className="font-titulo text-3xl font-bold text-cafe italic">
        {t("recipe.variants")}
      </h2>
      <RecipeGrid recipes={variants} className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" />
    </section>
  );
}
