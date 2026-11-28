import Link from "next/link";
import { ImagePlusIcon } from "lucide-react";
import { Heart } from "@/components/Heart";
import { SaveButton } from "@/components/SaveButton";
import { Button } from "@/components/ui/button";
import { Markdown } from "@/components/Markdown";
import { cn } from "@/lib/utils";
import type { SectionAudio } from "@/features/voz/audio";
import { speakH4, speakingSection, SpeakTitle } from "@/features/voz/speak-section";
import { t } from "@/lib/i18n";
import { recipeTarget } from "@/lib/stats";
import type { RecipeDetail } from "../queries";
import { IngredientList } from "./IngredientList";
import { NutritionDialog } from "./NutritionDialog";
import { RecipeSteps } from "./RecipeSteps";

/** Ingredients (and below them the link to the nutrition facts) beside the steps on wide screens, split by a golden
 *  rule (stacked on phones, ingredients first), then the story. Each section's ▶ plays its MP3 from `audio`, where
 *  there is one. The heart and Guardar sit at the right end of Preparación's title row; without steps, alone at the
 *  top of their column. After the steps, "Pegar un recuerdo" opens the form for the recipe's album. */
export function RecipeBody({ recipe, audio = {} }: { recipe: RecipeDetail; audio?: SectionAudio }) {
  return (
    <>
      <div className="grid gap-14 font-receta text-cafe lg:grid-cols-[minmax(0,502fr)_minmax(0,817fr)] lg:gap-15">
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
            className={cn("flex flex-col gap-8", speakingSection)}
          >
            <div className="flex items-center gap-4 border-b border-receta-linea pb-3">
              <SpeakTitle title={t("recipe.instructions")} src={audio.preparation}>
                <h2
                  id="receta-preparacion"
                  className="text-3xl font-semibold text-receta-acento md:text-titulo-seccion"
                >
                  {t("recipe.instructions")}
                </h2>
              </SpeakTitle>
              <div className="ml-auto flex gap-3">
                <Heart target={recipeTarget(recipe)} />
                <SaveButton target={recipeTarget(recipe)} />
              </div>
            </div>
            <RecipeSteps audio={audio}>{recipe.instructions}</RecipeSteps>
            {/* Provisional (PRD-11, decision 6), besides the album's own button. Without a session, the platform
                sends the person to /entrar and back here. */}
            <Button asChild variant="secondary" className="h-12 self-start px-6 font-cuenta text-base">
              <Link href={`/plataforma/recetas/${recipe.slug}/memorias/new`}>
                <ImagePlusIcon aria-hidden />
                {t("pegarRecuerdo.cta")}
              </Link>
            </Button>
          </section>
        )}
        {!recipe.instructions && (
          <div className="flex gap-3 justify-self-end">
            <Heart target={recipeTarget(recipe)} />
            <SaveButton target={recipeTarget(recipe)} />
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
    </>
  );
}
