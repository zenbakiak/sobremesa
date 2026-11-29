import Image from "next/image";
import Link from "next/link";
import { label, t } from "@/lib/i18n";
import { fileUrl } from "@/lib/pb";
import type { RelatedRecipe } from "../queries";

const HEX = /^#[0-9a-f]{6}$/i;

/** "Recetas relacionadas" (recipe-show-v3.md): a plain band, edge to edge, with up to five cards in a row that scrolls
 *  sideways (photo, dish-type tag in its color, or the recipe's panel color when it has none, and the title). Each
 *  card is a link, so Tab walks the row. Nothing when there are none. */
export function RelatedRecipes({ recipes }: { recipes: RelatedRecipe[] }) {
  if (recipes.length === 0) return null;
  return (
    <section
      aria-labelledby="receta-relacionadas"
      className="bg-relacionadas pt-16 pb-16 font-receta text-relacionadas-tinta md:pt-25 md:pb-25"
    >
      <div className="mx-auto flex w-full max-w-contenido flex-col gap-1 px-5 md:px-7.5">
        <h2 id="receta-relacionadas" className="text-3xl font-semibold italic md:text-titulo-seccion">
          {t("recipe.related")}
        </h2>
        <p className="text-xl md:text-2xl">{t("recipe.relatedSubtitle")}</p>
      </div>
      <ul className="relacionadas-fila mt-8 flex snap-x snap-mandatory gap-8 overflow-x-auto py-2 md:mt-10.5 md:gap-14">
        {recipes.map((r) => (
          <li key={r.id} className="w-4/5 shrink-0 snap-start md:w-112.5">
            <Link href={`/recetas/${r.slug}`} className="group flex flex-col gap-4 rounded-sm">
              <div className="relative aspect-relacionada overflow-hidden bg-hueso">
                {r.cover && (
                  <Image
                    src={fileUrl(r, r.cover, "600x400")}
                    alt={t("card.photoAlt", { title: r.title })}
                    fill
                    sizes="(min-width: 48rem) 450px, 80vw"
                    className="object-cover"
                  />
                )}
                {r.label && (
                  <span
                    className="receta-etiqueta absolute top-0 left-0 bg-receta-panel px-4 py-1 text-lg font-semibold text-papel italic"
                    style={HEX.test(r.label.color) ? { backgroundColor: r.label.color } : undefined}
                  >
                    {label(r.label.name)}
                  </span>
                )}
              </div>
              <h3 className="text-2xl font-semibold italic group-hover:underline md:text-tarjeta">
                {r.title}
              </h3>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
