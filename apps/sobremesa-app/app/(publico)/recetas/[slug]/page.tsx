import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { LiveRefresh } from "@/components/LiveRefresh";
import { TrackView } from "@/components/TrackView";
import { AddMemory } from "@/features/memorias/components/AddMemory";
import { hasRecipeMemories } from "@/features/memorias/queries";
import { RecipeBody } from "@/features/recetas/components/RecipeBody";
import { RecipeGallery } from "@/features/recetas/components/RecipeGallery";
import { RecipeHeader } from "@/features/recetas/components/RecipeHeader";
import { RecipeStory } from "@/features/recetas/components/RecipeStory";
import { RecipeVariants } from "@/features/recetas/components/RecipeVariants";
import { RelatedRecipes } from "@/features/recetas/components/RelatedRecipes";
import { recipeLd, recipeMetadata, recipeNotFoundMetadata } from "@/features/recetas/meta";
import { getRecipe, getRelated, getStoryMedia, getVariants } from "@/features/recetas/queries";
import { getSpeechAudio, sectionAudio } from "@/features/voz/audio";
import { serverPb } from "@/lib/pb";
import { recipeColorStyle } from "@/lib/recipe-color";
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
    // The recipe's own color (PRD-10) paints the hero panel and the related tags without one.
    <article style={recipeColorStyle(recipe.color)}>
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
      <RecipeHeader recipe={recipe} />
      <RecipeStory recipe={recipe} media={storyMedia} />
      <div className="receta-fondo pb-20">
        <div className="mx-auto flex w-full max-w-contenido flex-col gap-14 px-5 pt-12 pb-16 md:px-7.5">
          <RecipeBody recipe={recipe} audio={audio} />
          <RecipeGallery recipe={recipe} />
        </div>
        <AddMemory slug={recipe.slug} hasMemories={hasMemories} />
        <div className="mx-auto w-full max-w-contenido px-5 pt-14 empty:hidden md:px-7.5">
          <RecipeVariants variants={variants} />
        </div>
      </div>
      <RelatedRecipes recipes={related} />
    </article>
  );
}
