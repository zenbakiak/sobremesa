import type { Recipe, Term, User } from "@sobremesa/shared";
import { authorLink } from "@/lib/authors";
import { label } from "@/lib/i18n";
import { fileUrl } from "@/lib/pb";
import { recipeColorStyle } from "@/lib/recipe-color";
import { visibleTerms } from "@/lib/taxonomy";
import { PhotoCard } from "./PhotoCard";

/** A recipe as the cards show it: author and classification terms expanded (with their taxonomy, so a hidden one's
 *  terms stay off the card), and its color ("rgba(r, g, b, a)" or "",
 *  set by the server from the cover; PRD-10). */
export type RecipeCardData = Recipe & { color?: string; expand?: { author?: User; terms?: Term[] } };

/** Recipe card of the home carousel (Figma 247:115816). The band takes the recipe's color; without a valid one it
 *  keeps Figma's tone: amber for `featured` (the card in front, no veil), sage for the rest. */
export function RecipeCard({
  recipe,
  featured = false,
  veil = "none",
  sizes,
  className,
}: {
  recipe: RecipeCardData;
  featured?: boolean;
  veil?: "none" | "light" | "dark";
  sizes: string;
  className?: string;
}) {
  const color = recipeColorStyle(recipe.color);
  return (
    <PhotoCard
      href={`/recetas/${recipe.slug}`}
      title={recipe.title}
      author={authorLink(recipe.author, recipe.expand?.author)}
      meta={visibleTerms(recipe.expand?.terms).map((term) => label(term.name))}
      image={recipe.cover ? fileUrl(recipe, recipe.cover, "1200x800") : null}
      sizes={sizes}
      tone={color ? "receta" : featured ? "ambar" : "salvia"}
      style={color}
      veil={veil}
      className={className}
    />
  );
}
