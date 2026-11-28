import type { Media } from "@sobremesa/shared";
import { t } from "@/lib/i18n";
import { storyPhotos } from "../story";
import type { RecipeDetail } from "../queries";
import { StoryPhotos } from "./StoryPhotos";

/** The story of who shared the recipe (PRD-18, RecipeDetailV4.png), between the hero and the ingredients, over its
 *  tiles: `sharer_story` as plain text with a drop cap, then its photos. Shows what there is; nothing without both. */
export function RecipeStory({ recipe, media }: { recipe: RecipeDetail; media: Media[] }) {
  const text = recipe.sharer_story?.trim() ?? "";
  const photos = storyPhotos(recipe, media);
  if (!text && photos.length === 0) return null;
  return (
    <section aria-label={t("story.label", { title: recipe.title })} className="semblanza-fondo">
      <div className="mx-auto flex w-full max-w-contenido flex-col gap-16 px-5 py-14 md:px-7.5 md:py-24 lg:gap-36">
        {text && (
          <p className="mx-auto w-full max-w-232 font-cuenta text-lg/8 whitespace-pre-line text-tinta first-letter:float-left first-letter:mr-3 first-letter:font-receta first-letter:text-6xl first-letter:leading-none md:text-2xl/9 md:first-letter:text-7xl">
            {text}
          </p>
        )}
        {photos.length > 0 && <StoryPhotos title={recipe.title} photos={photos} />}
      </div>
    </section>
  );
}
