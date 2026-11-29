import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { LiveRefresh } from "@/components/LiveRefresh";
import { TrackView } from "@/components/TrackView";
import { AddMemory } from "@/features/memorias/components/AddMemory";
import { hasRecipeMemories } from "@/features/memorias/queries";
import { RecipeContent } from "@/features/recetas/components/RecipeContent";
import { RecipeVariants } from "@/features/recetas/components/RecipeVariants";
import { RelatedRecipes } from "@/features/recetas/components/RelatedRecipes";
import { recipeLd, recipeMetadata, recipeNotFoundMetadata } from "@/features/recetas/meta";
import { getRecipe, getRelated, getStoryMedia, getVariants } from "@/features/recetas/queries";
import { getSpeechAudio, sectionAudio } from "@/features/voz/audio";
import { serverPb } from "@/lib/pb";
import { jsonLdScript } from "@/lib/seo";
import { recipeTarget } from "@/lib/stats";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const recipe = await getRecipe((await params).slug);
  return recipe ? recipeMetadata(recipe) : recipeNotFoundMetadata;
}

export default async function RecipePage({ params }: Props) {
  await connection(); // published content changes: render per request, never at build time
  const recipe = await getRecipe((await params).slug);
  if (!recipe) notFound();
  const [hasMemories, storyMedia, variants, related, speech] = await Promise.all([
    hasRecipeMemories(recipe.id),
    getStoryMedia(recipe.id),
    getVariants(recipe),
    getRelated(recipe.id),
    getSpeechAudio(serverPb(), "recipe", recipe.id),
  ]);
  const audio = await sectionAudio(recipe, speech);
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(recipeLd(recipe)) }}
      />
      <LiveRefresh
        subs={[
          { collection: "recipes", topic: recipe.id },
          { collection: "notes", filter: `recipe = "${recipe.id}"` },
          { collection: "speech_audio", filter: `recipe = "${recipe.id}"` },
          { collection: "media", filter: `recipe = "${recipe.id}"` },
        ]}
      />
      <TrackView target={recipeTarget(recipe)} />
      <RecipeContent
        recipe={recipe}
        storyMedia={storyMedia}
        audio={audio}
        after={<RelatedRecipes recipes={related} />}
      >
        <AddMemory slug={recipe.slug} hasMemories={hasMemories} />
        <div className="mx-auto w-full max-w-contenido px-5 pt-14 empty:hidden md:px-7.5">
          <RecipeVariants variants={variants} />
        </div>
      </RecipeContent>
    </>
  );
}
