import Image from "next/image";
import Link from "next/link";
import { authorLink } from "@/lib/authors";
import { t, tAround } from "@/lib/i18n";
import { fileUrl } from "@/lib/pb";
import { visibleTerms } from "@/lib/taxonomy";
import { cn } from "@/lib/utils";
import { recipeRegion, recipeSource } from "../format";
import type { RecipeDetail } from "../queries";
import { RecipePostcard } from "./RecipePostcard";
import { RecipeTerms } from "./RecipeTerms";
import { RecipeTimes } from "./RecipeTimes";

/** Hero of a recipe page (recipe-show-v3.md): the cover bleeding to the left edge, a button that opens the recipe's
 *  postcard, and beside it (below on phones) the panel in the recipe's color (`--color-receta-panel`, set on the
 *  page's <article>) with the title, summary, who shared it (a link to their profile, plus
 *  whose kitchen it comes from when the editor filled `shared_by`), its classifications and its times. */
export function RecipeHeader({ recipe }: { recipe: RecipeDetail }) {
  const author = authorLink(recipe.author, recipe.expand?.author);
  const [byBefore, byAfter] = tAround("recipe.by", "name");
  const sharedBy = recipe.shared_by?.trim();
  const source = recipeSource(recipe.source);
  return (
    <header
      className={cn(
        "grid grid-cols-[minmax(0,1fr)] font-receta lg:min-h-157.5",
        recipe.cover && "lg:grid-cols-[minmax(0,594fr)_minmax(0,846fr)]",
      )}
    >
      {recipe.cover ? (
        <RecipePostcard
          title={recipe.title}
          cover={fileUrl(recipe, recipe.cover)}
          region={recipeRegion(visibleTerms(recipe.expand?.terms))}
          memory={recipe.memory ?? ""}
          className="relative block aspect-3/2 cursor-zoom-in focus-visible:-outline-offset-4 focus-visible:outline-papel lg:aspect-auto print:hidden"
        >
          <Image
            src={fileUrl(recipe, recipe.cover, "1200x800")}
            alt={t("card.photoAlt", { title: recipe.title })}
            fill
            preload
            sizes="(min-width: 64rem) 41vw, 100vw"
            className="object-cover"
          />
        </RecipePostcard>
      ) : null}
      <div className="receta-panel flex flex-col gap-8 px-5 py-10 text-papel md:px-12.5 md:py-12 print:gap-3 print:p-0 [&_a:focus-visible]:outline-papel">
        <h1 className="text-5xl leading-tight wrap-break-word italic md:text-7xl">{recipe.title}</h1>
        {recipe.summary && <p className="text-lg/8 tracking-receta md:text-resumen">{recipe.summary}</p>}
        {(author || source) && (
          <div className="flex flex-col gap-1 text-lg tracking-receta wrap-anywhere">
            {author && (
              <p>
                {byBefore}
                {author.href ? (
                  <Link href={author.href} className="underline underline-offset-4">
                    {author.name}
                  </Link>
                ) : (
                  author.name
                )}
                {byAfter}
                {sharedBy && t("recipe.sharedFrom", { name: sharedBy })}
              </p>
            )}
            {source && <p>{t("recipe.source", { source })}</p>}
          </div>
        )}
        <RecipeTerms terms={recipe.expand?.terms} />
        <RecipeTimes recipe={recipe} />
      </div>
    </header>
  );
}
