import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { t } from "@/lib/i18n";
import { PasteLink } from "./PasteLink";

export type AlbumHeaderProps = {
  title: string;
  subtitle: string;
  intro: string;
  /** The recipe of an album: "Volver a la receta", "Pegar un recuerdo" (from tablets up; phones have the bar) and
   *  the summary. Without it, /memorias. */
  recipe?: { slug: string; summary: string };
};

/** Heading of an album and of /memorias ("Álbum de la receta", "Memorias, todos los álbumes"). The intro is for
 *  tablets and up: the phone design goes straight from the subtitle to the filters. */
export function AlbumHeader({ title, subtitle, intro, recipe }: AlbumHeaderProps) {
  return (
    <section className="flex flex-wrap items-end justify-between gap-x-12 gap-y-8">
      <div className="flex min-w-0 flex-[999_1_32rem] flex-col gap-3 sm:gap-5">
        {recipe && (
          <Link
            href={`/recetas/${encodeURIComponent(recipe.slug)}`}
            className="inline-flex min-h-11 items-center gap-2 self-start text-base text-cafe underline underline-offset-4 sm:text-lg"
          >
            <ArrowLeftIcon aria-hidden className="size-4" />
            {t("album.back")}
          </Link>
        )}
        <div className="flex flex-col gap-2 font-titulo text-cafe italic">
          <h1 className="text-3xl leading-tight font-bold md:text-5xl md:leading-none">{title}</h1>
          <p className="text-xl md:text-subtitulo">{subtitle}</p>
        </div>
        <p className="hidden max-w-160 font-receta text-xl/8 text-cafe sm:block">{intro}</p>
      </div>
      {recipe && (
        <div className="hidden flex-[1_1_20rem] flex-col items-start gap-4 sm:flex">
          <PasteLink slug={recipe.slug} />
          <p className="text-base text-cafe italic">{recipe.summary}</p>
        </div>
      )}
    </section>
  );
}
