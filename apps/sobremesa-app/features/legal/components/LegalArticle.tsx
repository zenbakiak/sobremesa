import type { LegalPage } from "@sobremesa/shared";
import { Markdown } from "@/components/Markdown";
import { t } from "@/lib/i18n";
import { legalDate } from "../legal";

/** /aviso-de-privacidad and /terminos-y-condiciones (issue #91, no screen of its own): the institutional style of
 *  /nosotrxs and the FAQ on the cream background, the title in italic Playfair, then the date of the last change
 *  and the Markdown (with GFM tables) in a reading column (~70 characters a line). */
export function LegalArticle({ page }: { page: LegalPage }) {
  const updated = legalDate(page.updated);
  return (
    <article className="contenedor pt-12 pb-20 md:pt-24 md:pb-44">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-10 md:gap-14">
        <header className="flex flex-col gap-4 text-cafe">
          <h1 className="font-titulo text-4xl leading-tight font-semibold italic md:text-6xl">
            {page.title}
          </h1>
          {updated && (
            <p className="font-cuenta text-base">
              {t("legal.updated")} <time dateTime={page.updated.replace(" ", "T")}>{updated}</time>
            </p>
          )}
        </header>
        <Markdown gfm className="font-cuenta [&_h1,&_h2,&_h3,&_h4]:mt-4 [&_strong]:font-semibold">
          {page.body}
        </Markdown>
      </div>
    </article>
  );
}
