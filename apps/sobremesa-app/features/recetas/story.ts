// The photos of a recipe's story (PRD-18): the family's, the manuscript and the extra ones (`media` of the recipe, by
// `sort`), in that order. The page shows the first STORY_VISIBLE; the viewer goes through all of them.

import type { Media, Recipe } from "@sobremesa/shared";
import { t } from "@/lib/i18n";
import { fileUrl } from "@/lib/pb";

export const STORY_VISIBLE = 3;

export type StoryPhoto = { key: string; src: string; alt: string };

type StoryRecipe = Pick<Recipe, "id" | "collectionId" | "title" | "family_photo" | "manuscript_photo">;

/** Every photo of the story, each with its text for who can't see it. */
export function storyPhotos(recipe: StoryRecipe, media: Media[]): StoryPhoto[] {
  const title = recipe.title;
  const own = [
    { file: recipe.family_photo, alt: t("story.family", { title }) },
    { file: recipe.manuscript_photo, alt: t("story.manuscript", { title }) },
  ].flatMap(({ file, alt }) => (file ? [{ key: file, src: fileUrl(recipe, file), alt }] : []));
  const extra = media.map((m, i) => ({
    key: m.id,
    src: fileUrl(m, m.file),
    alt: m.description.trim() || t("story.extra", { n: i + 1, title }),
  }));
  return [...own, ...extra];
}
