import Image from "next/image";
import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import { t } from "@/lib/i18n";
import tiles from "@/public/inicio-mosaicos.webp";
import table from "@/public/inicio-mesa.webp";

/** Between the hero and the recipes (PRD-14, HomeV2.png): a quote and its author, the drawing of a set table and an
 *  invitation to write one's own recipe, over faint tiles. The images are built by scripts/portada.ts. */
export function TableQuote() {
  return (
    <section className="relative overflow-hidden bg-papel">
      <Image src={tiles} alt="" fill sizes="100vw" className="object-cover opacity-10" />
      <div className="relative mx-auto flex w-full max-w-contenido flex-col items-center gap-10 px-5 py-14 md:gap-14 md:px-40 md:py-20">
        <figure className="flex w-full flex-col gap-6 text-cafe">
          <blockquote className="font-titulo text-xl leading-snug font-semibold tracking-cita md:text-3xl">
            {t("home.quote")}
          </blockquote>
          <figcaption className="self-end font-titulo text-lg md:text-xl">
            — {t("home.quoteAuthor")}
          </figcaption>
        </figure>
        <Image
          src={table}
          alt={t("home.tableAlt")}
          sizes="(min-width: 64rem) 58rem, 100vw"
          className="h-auto w-full max-w-232"
        />
        <Link
          href="/plataforma/recetas/new"
          className="inline-flex items-center gap-2 rounded-sm text-lg text-cafe underline underline-offset-4"
        >
          {t("home.writeYourStory")}
          <ArrowRightIcon aria-hidden className="size-5" />
        </Link>
      </div>
    </section>
  );
}
