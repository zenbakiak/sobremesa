import Link from "next/link";
import type { Recipe } from "@sobremesa/shared";
import { fileUrl } from "@/lib/pb";
import { t } from "@/lib/i18n";
import { recipeTarget } from "@/lib/stats";
import { Count } from "./Stats";

export default function RecipeCard({ recipe }: { recipe: Recipe }) {
  return (
    <Link href={`/recetas/${recipe.slug}`} className="card">
      {recipe.cover ? <img src={fileUrl(recipe, recipe.cover, "600x400")} alt="" loading="lazy" /> : <div className="placeholder" />}
      <div className="card-body">
        <h3>{recipe.title}</h3>
        {recipe.summary && <p>{recipe.summary}</p>}
        {recipe.difficulty && <span className="badge">{t(`difficulty.${recipe.difficulty}`)}</span>}
        <Count target={recipeTarget(recipe)} />
      </div>
    </Link>
  );
}
