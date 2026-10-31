import { PhotoCard } from "@/components/PhotoCard";
import { label } from "@/lib/i18n";
import { fileUrl } from "@/lib/pb";
import type { RecipeCardData } from "../queries";

/** Recipe card of the home carousel (Figma 247:115816). `featured` is the card in front: amber band, no veil. */
export function RecipeCard({
  recipe,
  featured = false,
  veil = "none",
  sizes,
}: {
  recipe: RecipeCardData;
  featured?: boolean;
  veil?: "none" | "light" | "dark";
  sizes: string;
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
    />
  );
}
