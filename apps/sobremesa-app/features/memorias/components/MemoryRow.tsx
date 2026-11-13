import { SectionHeading } from "@/components/SectionHeading";
import { t } from "@/lib/i18n";
import type { MemoryCardData } from "../queries";
import { MemoryCard } from "@/components/MemoryCard";

/** "El origen del sazón" (Figma 247:115827): a horizontally scrolling row of memories that runs off the right edge. */
export function MemoryRow({ memories }: { memories: MemoryCardData[] }) {
  return (
    <section
      aria-labelledby="inicio-memorias"
      className="mx-auto flex w-full max-w-contenido flex-col gap-6.25 pt-10 pb-20 pl-5 md:pl-15"
    >
      <SectionHeading
        id="inicio-memorias"
        title={t("home.memoriesTitle")}
        subtitle={t("home.memoriesSubtitle")}
        subtitleWeight="medium"
        className="pr-5 md:pr-7.5"
      />
      {memories.length > 0 ? (
        // The 4 px padding (pulled back with -ml-1) leaves room for the focus ring, which the scroller would clip.
        <ul className="-mt-1 -ml-1 flex snap-x snap-mandatory scroll-pl-1 gap-5 overflow-x-auto pt-1 pr-5 pb-2 pl-1">
          {memories.map((memory) => (
            <li key={memory.id} className="aspect-memoria w-4/5 shrink-0 snap-start md:w-memoria">
              <MemoryCard memory={memory} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="pr-5 text-lg text-cafe italic">{t("home.memoriesEmpty")}</p>
      )}
    </section>
  );
}
