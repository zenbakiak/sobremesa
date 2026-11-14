import { t } from "@/lib/i18n";

/** Heading of /grafo, in the style of the album pages (AlbumHeader): title, a short intro and the summary. */
export function GraphHeader({ summary }: { summary?: string }) {
  return (
    <section className="flex flex-col gap-3 sm:gap-5">
      <h1 className="font-titulo text-3xl leading-tight font-bold text-cafe italic md:text-5xl md:leading-none">
        {t("graph.title")}
      </h1>
      <p className="max-w-160 font-receta text-lg/7 text-cafe sm:text-xl/8">{t("graph.intro")}</p>
      {summary && <p className="text-base text-cafe italic">{summary}</p>}
    </section>
  );
}
