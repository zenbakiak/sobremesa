import { Heart } from "@/components/Heart";
import { SaveButton } from "@/components/SaveButton";
import { Markdown } from "@/components/Markdown";
import { cn } from "@/lib/utils";
import type { SectionAudio } from "@/features/voz/audio";
import { speakH4, speakingSection, SpeakTitle } from "@/features/voz/speak-section";
import { t } from "@/lib/i18n";
import { recipeTarget } from "@/lib/stats";
import type { RecipeDetail } from "../queries";
import { IngredientList } from "./IngredientList";
import { NutritionDialog } from "./NutritionDialog";
import { hasNutrition, NutritionTable } from "./NutritionTable";
import { PrintButton } from "./PrintButton";
import { RecipeSteps } from "./RecipeSteps";

/** Ingredients (and below them the link to the nutrition facts) beside the steps on wide screens, split by a golden
 *  rule (stacked on phones, ingredients first), then the story. Each section's ▶ plays its MP3 from `audio`, where
 *  there is one. The heart, Guardar and Imprimir sit at the right end of Preparación's title row (under the title on
 *  phones, where they don't fit beside it); without steps, alone at the top of their column. The invitation to paste a memory has its own band under the body since PRD-18 (AddMemory). */
export function RecipeBody({ recipe, audio = {} }: { recipe: RecipeDetail; audio?: SectionAudio }) {
  return (
    <>
      <div className="grid gap-14 font-receta text-cafe lg:grid-cols-[minmax(0,502fr)_minmax(0,817fr)] lg:gap-15 print:gap-6">
        <div className="flex flex-col gap-8 border-receta-separador empty:border-0 lg:border-r">
          <IngredientList
            recipeId={recipe.id}
            lines={recipe.ingredient_lines}
            servings={recipe.servings}
            audio={audio}
            yield={recipe.yield}
          />
          <NutritionDialog facts={recipe.nutrition} manual={recipe.nutrition_manual} />
        </div>
        {recipe.instructions && (
          <section
            aria-labelledby="receta-preparacion"
            className={cn("flex flex-col gap-8 print:gap-3", speakingSection)}
          >
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-receta-linea pb-3 print:break-after-avoid">
              <SpeakTitle title={t("recipe.instructions")} src={audio.preparation}>
                <h2
                  id="receta-preparacion"
                  className="text-3xl font-semibold text-receta-acento md:text-titulo-seccion"
                >
                  {t("recipe.instructions")}
                </h2>
              </SpeakTitle>
              <div className="ml-auto flex gap-3 print:hidden">
                <Heart target={recipeTarget(recipe)} />
                <SaveButton target={recipeTarget(recipe)} />
                <PrintButton />
              </div>
            </div>
            <RecipeSteps audio={audio}>{recipe.instructions}</RecipeSteps>
          </section>
        )}
        {!recipe.instructions && (
          <div className="flex gap-3 justify-self-end print:hidden">
            <Heart target={recipeTarget(recipe)} />
            <SaveButton target={recipeTarget(recipe)} />
            <PrintButton />
          </div>
        )}
      </div>
      {recipe.story && (
        <section aria-labelledby="receta-historia" className="flex max-w-3xl flex-col gap-5">
          <h2 id="receta-historia" className="font-titulo text-3xl font-bold text-cafe italic">
            {t("recipe.story")}
          </h2>
          <Markdown h4Sections={speakH4(audio, "story")}>{recipe.story}</Markdown>
        </section>
      )}
      {/* On paper the nutrition facts close the recipe as a table: there the dialog can't open. */}
      {hasNutrition(recipe.nutrition) && (
        <section
          aria-labelledby="receta-nutricion"
          className="hidden break-inside-avoid print:flex print:flex-col print:gap-3"
        >
          <h2 id="receta-nutricion">{t("nutrition.title")}</h2>
          <NutritionTable facts={recipe.nutrition} manual={recipe.nutrition_manual} />
        </section>
      )}
    </>
  );
}
