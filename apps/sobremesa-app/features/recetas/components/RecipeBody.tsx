import { Markdown } from "@/components/Markdown";
import { t } from "@/lib/i18n";
import type { RecipeDetail } from "../queries";
import { IngredientList } from "./IngredientList";

/** The story, then ingredients beside the steps on wide screens (stacked on phones, ingredients first). */
export function RecipeBody({ recipe }: { recipe: RecipeDetail }) {
  return (
    <>
      {recipe.story && (
        <section aria-labelledby="receta-historia" className="flex max-w-3xl flex-col gap-5">
          <h2 id="receta-historia" className="font-titulo text-3xl font-bold text-cafe italic">
            {t("recipe.story")}
          </h2>
          <Markdown>{recipe.story}</Markdown>
        </section>
      )}
      <div className="grid gap-12 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <IngredientList lines={recipe.ingredient_lines} />
        {recipe.instructions && (
          <section aria-labelledby="receta-preparacion" className="flex flex-col gap-5">
            <h2 id="receta-preparacion" className="font-titulo text-3xl font-bold text-cafe italic">
              {t("recipe.instructions")}
            </h2>
            <Markdown>{recipe.instructions}</Markdown>
          </section>
        )}
      </div>
    </>
  );
}
