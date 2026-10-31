import type { Recipe, Term, User } from "@sobremesa/shared";
import { label } from "@/lib/i18n";
import { fileUrl } from "@/lib/pb";
import { PhotoCard } from "./PhotoCard";

/** A recipe as the cards show it: author and classification terms expanded. */
export type RecipeCardData = Recipe & { expand?: { author?: User; terms?: Term[] } };

/** Recipe card of the home carousel (Figma 247:115816). `featured` is the card in front: amber band, no veil. */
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
  return (
    <PhotoCard
      href={`/recetas/${recipe.slug}`}
      title={recipe.title}
      author={recipe.expand?.author?.name}
      meta={(recipe.expand?.terms ?? []).map((term) => label(term.name))}
      image={recipe.cover ? fileUrl(recipe, recipe.cover, "1200x800") : null}
      sizes={sizes}
      tone={featured ? "ambar" : "salvia"}
      veil={veil}
      className={className}
    />
  );
}
