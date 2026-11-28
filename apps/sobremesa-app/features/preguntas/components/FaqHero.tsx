import Image from "next/image";
import { t } from "@/lib/i18n";
import photo from "@/public/faq-hero.webp";

/** Hero of /preguntas-frecuentes (FAQContact.png): the light blue card with the page's title, its second line to the
 *  right, over the edge of the photo. On phones the card goes on top and the photo under it. The photo is built by
 *  scripts/preguntas.ts. */
export function FaqHero() {
  return (
    <section className="flex flex-col lg:flex-row lg:items-center">
      <div className="relative z-10 flex flex-col justify-center gap-8 rounded-t-xl bg-faq-cielo px-6 py-10 lg:h-147.5 lg:w-127 lg:shrink-0 lg:rounded-xl lg:px-13.5">
        <h1 className="flex flex-col font-titulo text-4xl leading-tight text-tinta md:text-5xl">
          <span>{t("faq.heroLine1")}</span>
          <span className="self-end font-semibold md:text-6xl">{t("faq.heroLine2")}</span>
        </h1>
        <p className="font-cuenta text-lg leading-7.5 text-tinta">{t("faq.description")}</p>
      </div>
      <div className="relative aspect-3/2 overflow-hidden rounded-b-xl lg:-ml-4 lg:aspect-auto lg:h-134 lg:flex-1 lg:rounded-l-none lg:rounded-r-xl">
        <Image
          src={photo}
          alt={t("faq.heroAlt")}
          fill
          preload
          sizes="(min-width: 64rem) 55vw, 100vw"
          placeholder="blur"
          className="object-cover"
        />
      </div>
    </section>
  );
}
