import type { Media } from "@sobremesa/shared";
import type { SectionAudio } from "@/features/voz/audio";
import { recipeColorStyle } from "@/lib/recipe-color";
import type { RecipeDetail } from "../queries";
import { RecipeBody } from "./RecipeBody";
import { RecipeGallery } from "./RecipeGallery";
import { RecipeHeader } from "./RecipeHeader";
import { RecipeStory } from "./RecipeStory";

/** A recipe as its page shows it: the hero, the sharer's story with its photos (`storyMedia`), the ingredients and
 *  preparation (each section read aloud from `audio`, if any) and the gallery. The public page and the moderation
 *  preview both render this, so they can't drift apart. `children` goes on the same background after the content
 *  (the public page's memories and variants), `after` below it (the related recipes). */
export function RecipeContent({
  recipe,
  storyMedia,
  audio,
  children,
  after,
}: {
  recipe: RecipeDetail;
  storyMedia: Media[];
  audio?: SectionAudio;
  children?: React.ReactNode;
  after?: React.ReactNode;
}) {
  return (
    // The recipe's own color (PRD-10) paints the hero panel and the related tags without one.
    <article style={recipeColorStyle(recipe.color)}>
      <RecipeHeader recipe={recipe} />
      <RecipeStory recipe={recipe} media={storyMedia} />
      <div className="receta-fondo pb-20">
        <div className="mx-auto flex w-full max-w-contenido flex-col gap-14 px-5 pt-12 pb-16 md:px-7.5">
          <RecipeBody recipe={recipe} audio={audio} />
          <RecipeGallery recipe={recipe} />
        </div>
        {children}
      </div>
      {after}
    </article>
  );
}
