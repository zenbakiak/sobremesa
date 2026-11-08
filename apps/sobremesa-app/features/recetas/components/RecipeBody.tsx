import { Markdown } from "@/components/Markdown";
import { t } from "@/lib/i18n";
import type { RecipeDetail } from "../queries";
import { IngredientList } from "./IngredientList";
import { RecipeSteps } from "./RecipeSteps";

/** Ingredients beside the steps on wide screens, split by a golden rule (stacked on phones, ingredients first),
 *  then the story. */
export function RecipeBody({ recipe }: { recipe: RecipeDetail }) {
  return (
    <>
      <div className="grid gap-14 font-receta text-cafe lg:grid-cols-[minmax(0,502fr)_minmax(0,817fr)] lg:gap-15">
        <div className="border-receta-separador empty:border-0 lg:border-r">
          <IngredientList
            recipeId={recipe.id}
            lines={recipe.ingredient_lines}
            servings={recipe.servings}
            yield={recipe.yield}
          />
        </div>
        {recipe.instructions && (
          <section aria-labelledby="receta-preparacion" className="flex flex-col gap-8">
            <h2
              id="receta-preparacion"
              className="border-b border-receta-linea pb-3 text-3xl font-semibold text-receta-acento italic md:text-4xl"
            >
              {t("recipe.instructions")}
            </h2>
            <RecipeSteps>{recipe.instructions}</RecipeSteps>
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
