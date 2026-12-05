import Image from "next/image";
import Link from "next/link";
import { authorLink } from "@/lib/authors";
import { label, t } from "@/lib/i18n";
import { fileUrl } from "@/lib/pb";
import { visibleTerms } from "@/lib/taxonomy";
import type { RecipeCardData } from "./RecipeCard";

/** Terms shown as pills (two in Profile-*.png; the dark card keeps up to four too). */
const MAX_TERMS = 4;

/** Light recipe card of the public profile (Profile-misRecetas.png, Profile-favoritos.png, PRD-17): a framed card with
 *  the rounded photo on top, then the title, the summary (three lines at most) and the terms as pills. Like
 *  `PhotoCard`, the whole card opens the recipe through a link under its content, which lets the pointer through; only
 *  the author's name, a second link to their profile, takes it. So no link sits inside another. */
export function RecipeLightCard({ recipe, sizes }: { recipe: RecipeCardData; sizes: string }) {
  const author = authorLink(recipe.author, recipe.expand?.author);
  const terms = visibleTerms(recipe.expand?.terms).slice(0, MAX_TERMS);
  return (
    <div className="relative flex h-full flex-col gap-3 rounded-sm border border-tinta/40 p-2.5 text-tinta">
      <Link
        href={`/recetas/${recipe.slug}`}
        aria-label={recipe.title}
        className="absolute inset-0 rounded-[inherit]"
      />
      <div className="pointer-events-none relative aspect-perfil-receta overflow-hidden rounded-sm bg-hueso">
        {recipe.cover ? (
          <Image
            src={fileUrl(recipe, recipe.cover, "600x400")}
            alt={t("card.photoAlt", { title: recipe.title })}
            fill
            sizes={sizes}
            className="object-cover"
          />
        ) : (
          <div role="img" aria-label={t("card.noPhoto")} className="receta-panel absolute inset-0" />
        )}
      </div>
      <div className="pointer-events-none relative flex flex-1 flex-col gap-2 px-1 pb-1 font-titulo">
        <div className="flex flex-col">
          <h3 className="text-lg font-medium">{recipe.title}</h3>
          {author?.href ? (
            <Link
              href={author.href}
              className="pointer-events-auto self-start text-sm text-cafe italic underline-offset-3 hover:underline"
            >
              {author.name}
            </Link>
          ) : (
            author && <p className="text-sm text-cafe italic">{author.name}</p>
          )}
        </div>
        {recipe.summary && <p className="line-clamp-3 text-sm text-cafe">{recipe.summary}</p>}
        {terms.length > 0 && (
          <ul className="mt-auto flex flex-wrap gap-2 pt-1 text-xs">
            {terms.map((term) => (
              <li key={term.id} className="rounded-full border border-tinta/60 px-2.5 py-0.5">
                {label(term.name)}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
