import Image from "next/image";
import { t } from "@/lib/i18n";
import { fileUrl } from "@/lib/pb";
import type { RecipeDetail } from "../queries";

/** Extra photos of the recipe; each opens the full-size file. */
export function RecipeGallery({ recipe }: { recipe: RecipeDetail }) {
  const photos = recipe.gallery ?? [];
  if (photos.length === 0) return null;
  return (
    <section aria-labelledby="receta-galeria" className="flex flex-col gap-5 print:hidden">
      <h2 id="receta-galeria" className="font-titulo text-3xl font-bold text-cafe italic">
        {t("recipe.gallery")}
      </h2>
      <ul className="grid grid-cols-2 gap-4 md:grid-cols-3">
        {photos.map((file, i) => (
          <li key={file}>
            <a href={fileUrl(recipe, file)} className="relative block aspect-3/2 overflow-hidden rounded-xl">
              <Image
                src={fileUrl(recipe, file, "600x400")}
                alt={t("recipe.galleryPhoto", { n: i + 1, title: recipe.title })}
                fill
                sizes="(min-width: 48rem) 33vw, 50vw"
                className="object-cover"
              />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
