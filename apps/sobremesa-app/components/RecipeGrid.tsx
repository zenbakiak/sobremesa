import { RecipeCard, type RecipeCardData } from "./RecipeCard";

/** Recipe cards in a grid: one column on phones, up to three beside the filters. */
export function RecipeGrid({ recipes, className }: { recipes: RecipeCardData[]; className?: string }) {
  return (
    <ul className={className ?? "grid gap-6 sm:grid-cols-2 xl:grid-cols-3"}>
      {recipes.map((recipe) => (
        <li key={recipe.id} className="aspect-receta">
          <RecipeCard
            recipe={recipe}
            sizes="(min-width: 80rem) 22rem, (min-width: 40rem) 45vw, 90vw"
            veil="light"
            className="rounded-2xl"
          />
        </li>
      ))}
    </ul>
  );
}
