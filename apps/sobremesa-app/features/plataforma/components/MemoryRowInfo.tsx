import Link from "next/link";
import { t } from "@/lib/i18n";
import { albumHref } from "../pegar/links";
import type { MyItem } from "../queries";

/** What a row of "Mis memorias" adds (PRD-11 §8): the memory's kind and the album of its recipe. An older memory
 *  without a recipe, or whose recipe is no longer published, has no album and can't be edited: it says so. */
export function MemoryRowInfo({ item }: { item: MyItem }) {
  const recipe = item.expand?.recipe;
  return (
    <p className="flex flex-wrap gap-x-3 gap-y-1 text-base">
      <span className="font-semibold">{t(`album.kind.${item.kind || "memory"}`)}</span>
      {recipe ? (
        <Link href={albumHref(recipe.slug)} className="text-secondary underline underline-offset-4">
          {t("album.from", { recipe: recipe.title })}
        </Link>
      ) : (
        <span className="text-muted-foreground">
          {t(item.recipe ? "myMemories.recipeGone" : "myMemories.noRecipe")}
        </span>
      )}
    </p>
  );
}
