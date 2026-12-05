import Image from "next/image";
import Link from "next/link";
import type { RecipeCardData } from "@/components/RecipeCard";
import { label, t } from "@/lib/i18n";
import { fileUrl } from "@/lib/pb";
import { termRef, visibleTerms } from "@/lib/taxonomy";
import { pill } from "./pill";

/** Tags shown on each recipe. */
const ROW_TERMS = 2;

/** A recipe of Nuestras recetas 2: the photo on the left (above on phones), then the title, the summary and its first
 *  two visible terms, each a link that filters the page by it (`termHref`). The title is the link to the recipe; the
 *  photo repeats it for the pointer only. */
export function RecipeRow({
  recipe,
  termHref,
}: {
  recipe: RecipeCardData;
  termHref: (ref: string) => string;
}) {
  const href = `/recetas/${recipe.slug}`;
  const terms = visibleTerms(recipe.expand?.terms)
    .flatMap((term) => {
      const ref = termRef(term, term.expand?.taxonomy?.key);
      return ref ? [{ ref, name: label(term.name) }] : [];
    })
    .slice(0, ROW_TERMS);
  return (
    <article className="group flex flex-wrap items-center gap-x-10 gap-y-6 rounded-lg border border-recetario-marco p-4 md:p-6">
      <Link
        href={href}
        tabIndex={-1}
        aria-hidden
        className="relative block aspect-recetario min-w-0 shrink grow basis-80 overflow-hidden rounded-lg bg-hueso md:grow-0 md:basis-107.5"
      >
        {recipe.cover ? (
          <Image
            src={fileUrl(recipe, recipe.cover, "1200x800")}
            alt=""
            fill
            sizes="(min-width: 48rem) 27rem, 90vw"
            className="object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-102"
          />
        ) : (
          <div className="receta-panel absolute inset-0" />
        )}
      </Link>
      <div className="flex min-w-0 shrink grow-999 basis-105 flex-col gap-4">
        <h3 className="font-serif text-titulo-paso font-bold text-recetario-titulo">
          <Link href={href} className="underline-offset-4 hover:underline">
            {recipe.title}
          </Link>
        </h3>
        {recipe.summary && (
          <p className="text-lg text-recetario-texto md:text-justify md:text-xl">{recipe.summary}</p>
        )}
        {terms.length > 0 && (
          <ul className="flex flex-wrap gap-x-5 gap-y-3 pt-2">
            {terms.map((term) => (
              <li key={term.ref}>
                <Link
                  href={termHref(term.ref)}
                  aria-label={t("recipes.byTerm", { name: term.name })}
                  className={pill({ tone: "on" })}
                >
                  {term.name}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}
