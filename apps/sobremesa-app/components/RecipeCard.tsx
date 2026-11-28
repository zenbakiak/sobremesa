import type { Recipe, Term, User } from "@sobremesa/shared";
import { label } from "@/lib/i18n";
import { fileUrl } from "@/lib/pb";
import { recipeColorStyle } from "@/lib/recipe-color";
import { profileHref } from "@/lib/site-config";
import { PhotoCard } from "./PhotoCard";

/** A recipe as the cards show it: author and classification terms expanded, and its color ("rgba(r, g, b, a)" or "",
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
  const author = recipe.expand?.author?.name;
  return (
    <PhotoCard
      href={`/recetas/${recipe.slug}`}
      title={recipe.title}
      author={author && recipe.author ? { name: author, href: profileHref(recipe.author) } : undefined}
      meta={(recipe.expand?.terms ?? []).map((term) => label(term.name))}
      image={recipe.cover ? fileUrl(recipe, recipe.cover, "1200x800") : null}
      sizes={sizes}
      tone={color ? "receta" : featured ? "ambar" : "salvia"}
      style={color}
      veil={veil}
      className={className}
    />
  );
}
