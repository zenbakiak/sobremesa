import type { Metadata } from "next";
import { connection } from "next/server";
import { SearchSync } from "@/components/SearchSync";
import { filterKind, parseKindFilter } from "@/features/memorias/album";
import { AlbumBoard } from "@/features/memorias/components/AlbumBoard";
import { AlbumHeader } from "@/features/memorias/components/AlbumHeader";
import { KindFilters } from "@/features/memorias/components/KindFilters";
import { getFirstPage } from "@/features/memorias/memories-api";
import { memoriesMetadata } from "@/features/memorias/meta";
import { t } from "@/lib/i18n";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export const metadata: Metadata = memoriesMetadata();

export default async function MemoriesPage({ searchParams }: Props) {
  await connection(); // published memories change: render per request
  const query = await searchParams;
  const filter = parseKindFilter(query.tipo);
  const kind = filterKind(filter);
  const first = (await getFirstPage(undefined, kind)) ?? { items: [], next: null };
  return (
    <div className="mx-auto flex w-full max-w-contenido flex-col gap-5 px-5 pt-5 pb-20 sm:gap-10 sm:pt-12 md:px-15">
      <AlbumHeader
        title={t("memories.title")}
        subtitle={t("memories.subtitle")}
        intro={t("memories.intro")}
      />
      <SearchSync path="/memorias" rendered={query} />
      <KindFilters base="/memorias" active={filter} />
      <AlbumBoard key={filter} kind={kind} initial={first} />
      <p className="text-center text-base text-cafe italic">{t("memories.howToPaste")}</p>
    </div>
  );
}
