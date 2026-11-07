import { Markdown } from "@/components/Markdown";
import { t } from "@/lib/i18n";
import type { RecipeDetail } from "../queries";
import { IngredientList } from "./IngredientList";
import { RecipeTimes } from "./RecipeTimes";

/** Times and ingredients beside the steps on wide screens (stacked on phones, ingredients first), then the story. */
export function RecipeBody({ recipe }: { recipe: RecipeDetail }) {
  return (
    <>
      <div className="grid gap-14 font-receta text-cafe lg:grid-cols-[minmax(0,22.5rem)_minmax(0,1fr)] lg:gap-27">
        <div className="flex flex-col gap-16">
          <RecipeTimes recipe={recipe} />
          <IngredientList lines={recipe.ingredient_lines} servings={recipe.servings} yield={recipe.yield} />
        </div>
        {recipe.instructions && (
          <section aria-labelledby="receta-preparacion" className="flex flex-col gap-1">
            <h2 id="receta-preparacion" className="text-xl font-semibold">
              {t("recipe.instructions")}
            </h2>
            <Markdown className="md:text-justify md:leading-7.5">{recipe.instructions}</Markdown>
          </section>
        )}
      </div>
      {recipe.story && (
        <section aria-labelledby="receta-historia" className="flex max-w-3xl flex-col gap-5">
          <h2 id="receta-historia" className="font-titulo text-3xl font-bold text-cafe italic">
            {t("recipe.story")}
          </h2>
          <Markdown>{recipe.story}</Markdown>
        </section>
      )}
    </>
  );
}
