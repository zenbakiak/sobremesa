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
    // On paper (`receta-impresa`, app/globals.css) only the recipe: no photos, story band, memories or related ones.
    <article style={recipeColorStyle(recipe.color)} className="receta-impresa">
      <RecipeHeader recipe={recipe} />
      <RecipeStory recipe={recipe} media={storyMedia} />
      <div className="receta-fondo pb-20 print:pb-0">
        <div className="contenedor flex flex-col gap-14 pt-12 pb-16 print:gap-6 print:px-0 print:pt-6 print:pb-0">
          <RecipeBody recipe={recipe} audio={audio} />
          <RecipeGallery recipe={recipe} />
        </div>
        <div className="print:hidden">{children}</div>
      </div>
      <div className="print:hidden">{after}</div>
    </article>
  );
}
