import Image from "next/image";
import Link from "next/link";
import { label, t } from "@/lib/i18n";
import { fileUrl } from "@/lib/pb";
import type { RelatedRecipe } from "../queries";

const HEX = /^#[0-9a-f]{6}$/i;

/** "Recetas relacionadas" (recipe-show-v2.md): a blue talavera band, edge to edge, with up to three cards (photo,
 *  dish-type tag in its color, or the hero's wine when it has none, and the title). Nothing when there are none. */
export function RelatedRecipes({ recipes }: { recipes: RelatedRecipe[] }) {
  if (recipes.length === 0) return null;
  return (
    <section
      aria-labelledby="receta-relacionadas"
      className="talavera talavera-cielo relative isolate bg-relacionadas font-receta text-white"
    >
      <div className="mx-auto flex w-full max-w-contenido flex-col gap-8 px-5 py-16 md:px-7.5 md:py-20">
        <div className="flex flex-col gap-1">
          <h2 id="receta-relacionadas" className="text-3xl font-semibold italic md:text-4xl">
            {t("recipe.related")}
          </h2>
          <p className="text-xl md:text-2xl">{t("recipe.relatedSubtitle")}</p>
        </div>
        <ul className="grid gap-10 md:grid-cols-3 md:gap-14">
          {recipes.map((r) => (
            <li key={r.id}>
              <Link href={`/recetas/${r.slug}`} className="group flex flex-col gap-3 rounded-sm">
                <div className="relative aspect-relacionada overflow-hidden bg-relacionadas-patron">
                  {r.cover && (
                    <Image
                      src={fileUrl(r, r.cover, "600x400")}
                      alt={t("card.photoAlt", { title: r.title })}
                      fill
                      sizes="(min-width: 48rem) 31vw, 100vw"
                      className="object-cover"
                    />
                  )}
                  {r.label && (
                    <span
                      className="absolute top-0 left-0 bg-vino px-4 py-0.5 text-lg font-semibold italic"
                      style={HEX.test(r.label.color) ? { backgroundColor: r.label.color } : undefined}
                    >
                      {label(r.label.name)}
                    </span>
                  )}
                </div>
                <h3 className="text-2xl font-semibold italic group-hover:underline md:text-3xl">{r.title}</h3>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
