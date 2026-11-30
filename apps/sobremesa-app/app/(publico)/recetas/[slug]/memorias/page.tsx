import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { SearchSync } from "@/components/SearchSync";
import { filterKind, parseKindFilter, albumHref, summaryText } from "@/features/memorias/album";
import { AlbumBoard } from "@/features/memorias/components/AlbumBoard";
import { AlbumHeader } from "@/features/memorias/components/AlbumHeader";
import { KindFilters } from "@/features/memorias/components/KindFilters";
import { PasteLink } from "@/features/memorias/components/PasteLink";
import { getAlbumRecipe, getFirstPage } from "@/features/memorias/memories-api";
import { albumMetadata } from "@/features/memorias/meta";
import { recipeNotFoundMetadata } from "@/features/recetas/meta";
import { t } from "@/lib/i18n";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const recipe = await getAlbumRecipe((await params).slug);
  return recipe ? albumMetadata(recipe) : recipeNotFoundMetadata;
}

export default async function AlbumPage({ params, searchParams }: Props) {
  await connection(); // published memories change: render per request
  const recipe = await getAlbumRecipe((await params).slug);
  if (!recipe) notFound();
  const query = await searchParams;
  const filter = parseKindFilter(query.tipo);
  const kind = filterKind(filter);
  const first = await getFirstPage(recipe.slug, kind);
  if (!first) notFound();
  const summary = summaryText(first.summary ?? { memories: 0, people: 0 });
  return (
    <div className="mx-auto flex w-full max-w-contenido flex-col gap-5 px-5 pt-5 pb-28 sm:gap-10 sm:pt-12 sm:pb-20 md:px-15">
      <AlbumHeader
        title={t("album.title", { recipe: recipe.title })}
        subtitle={t("album.subtitle")}
        intro={t("album.intro")}
        recipe={{ slug: recipe.slug, summary }}
      />
      <SearchSync path={albumHref(recipe.slug)} rendered={query} />
      <KindFilters base={albumHref(recipe.slug)} active={filter} />
      <AlbumBoard key={filter} recipe={{ id: recipe.id, slug: recipe.slug }} kind={kind} initial={first} />
      {/* On phones the button stays at hand, at the bottom of the screen. */}
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-background p-5 sm:hidden">
        <PasteLink slug={recipe.slug} className="flex min-h-13 w-full text-lg" />
      </div>
    </div>
  );
}
