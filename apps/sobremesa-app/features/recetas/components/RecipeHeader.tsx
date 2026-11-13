import Image from "next/image";
import { t } from "@/lib/i18n";
import { fileUrl } from "@/lib/pb";
import { cn } from "@/lib/utils";
import type { RecipeDetail } from "../queries";
import { RecipeTerms } from "./RecipeTerms";
import { RecipeTimes } from "./RecipeTimes";

/** Hero of a recipe page: the cover bleeding to the left edge and, beside it (below on phones), the wine panel with
 *  the title, summary, who shared it, its classifications and its times. */
export function RecipeHeader({ recipe }: { recipe: RecipeDetail }) {
  const author = recipe.expand?.author?.name;
  return (
    <header
      className={cn(
        "grid grid-cols-[minmax(0,1fr)] font-receta lg:min-h-157.5",
        recipe.cover && "lg:grid-cols-[minmax(0,670fr)_minmax(0,770fr)]",
      )}
    >
      {recipe.cover ? (
        <div className="relative aspect-3/2 lg:aspect-auto">
          <Image
            src={fileUrl(recipe, recipe.cover, "1200x800")}
            alt={t("card.photoAlt", { title: recipe.title })}
            fill
            preload
            sizes="(min-width: 64rem) 47vw, 100vw"
            className="object-cover"
          />
        </div>
      ) : null}
      <div className="talavera relative isolate flex flex-col gap-8 bg-vino px-5 py-10 text-papel md:px-12.5 md:py-12 lg:gap-10 [&_a:focus-visible]:outline-papel">
        <h1 className="text-5xl leading-tight wrap-break-word italic md:text-7xl">{recipe.title}</h1>
        {recipe.summary && <p className="text-lg leading-7 md:text-justify">{recipe.summary}</p>}
        {(author || recipe.source) && (
          <div className="flex flex-col gap-1 text-lg wrap-anywhere">
            {author && <p>{t("recipe.by", { name: author })}</p>}
            {recipe.source && <p>{t("recipe.source", { source: recipe.source })}</p>}
          </div>
        )}
        <RecipeTerms terms={recipe.expand?.terms} />
        <RecipeTimes recipe={recipe} />
      </div>
    </header>
  );
}
