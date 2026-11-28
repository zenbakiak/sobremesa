import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { AboutPhoto } from "../photos";
import { AboutPhotos } from "./AboutPhotos";

const paragraph = "font-cuenta text-lg leading-8 md:text-2xl md:leading-9";

/** /nosotrxs (AboutUs.png): over faint tiles, the centered title, the first paragraph with a drop cap (hanging out
 *  of its indent on desktop), the main photo, the second paragraph and the carousel, in a 928 px reading column. */
export function About({ main, carousel }: { main: AboutPhoto; carousel: AboutPhoto[] }) {
  return (
    <div className="nosotrxs-fondo">
      <article className="mx-auto flex w-full max-w-242 flex-col gap-12 px-5 pt-14 pb-24 md:gap-14 md:pt-24 md:pb-44">
        <div className="flex flex-col items-center gap-4 text-center font-serif md:mb-2 md:gap-6">
          <p className="text-3xl tracking-wide md:text-5xl">{t("site.name")}</p>
          <h1 className="text-6xl font-semibold italic md:text-9xl">{t("nav.about")}</h1>
        </div>
        <p
          className={cn(
            paragraph,
            "first-letter:float-left first-letter:mr-2 first-letter:font-serif first-letter:text-6xl first-letter:leading-none md:pl-9.5 md:first-letter:-ml-9.5 md:first-letter:text-7xl",
          )}
        >
          {t("about.intro")}
        </p>
        <AboutPhotos main={main} carousel={carousel}>
          <p className={paragraph}>{t("about.body")}</p>
        </AboutPhotos>
      </article>
    </div>
  );
}
