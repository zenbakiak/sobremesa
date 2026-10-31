import Image from "next/image";
import { Heart } from "@/components/Heart";
import { t } from "@/lib/i18n";
import { fileUrl } from "@/lib/pb";
import { recipeTarget } from "@/lib/stats";
import type { RecipeDetail } from "../queries";
import { RecipeFacts } from "./RecipeFacts";
import { RecipeTerms } from "./RecipeTerms";

/** Top of a recipe page: title, who shared it and where it comes from, classifications, heart, facts and cover. */
export function RecipeHeader({ recipe }: { recipe: RecipeDetail }) {
  const author = recipe.expand?.author?.name;
  return (
    <header className="grid gap-8 lg:grid-cols-2 lg:items-start lg:gap-12">
      <div className="flex flex-col gap-5 lg:order-1">
        <h1 className="font-titulo text-4xl font-bold text-cafe italic md:text-5xl">{recipe.title}</h1>
        {recipe.summary && <p className="text-xl leading-8">{recipe.summary}</p>}
        {(author || recipe.source) && (
          <div className="flex flex-col gap-1 text-lg text-muted-foreground italic">
            {author && <p>{t("recipe.by", { name: author })}</p>}
            {recipe.source && <p>{t("recipe.source", { source: recipe.source })}</p>}
          </div>
        )}
        <RecipeTerms terms={recipe.expand?.terms} />
        <Heart target={recipeTarget(recipe)} />
        <RecipeFacts recipe={recipe} />
      </div>
      {recipe.cover ? (
        <div className="relative aspect-3/2 overflow-hidden rounded-2xl lg:order-2">
          <Image
            src={fileUrl(recipe, recipe.cover, "1200x800")}
            alt={t("card.photoAlt", { title: recipe.title })}
            fill
            loading="eager"
            sizes="(min-width: 64rem) 50vw, 100vw"
            className="object-cover"
          />
        </div>
      ) : null}
    </header>
  );
}
