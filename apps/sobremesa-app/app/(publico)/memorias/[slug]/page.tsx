import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { LiveRefresh } from "@/components/LiveRefresh";
import { TrackView } from "@/components/TrackView";
import { memoryTitle } from "@/features/memorias/album";
import { MemoryEntry } from "@/components/memory/MemoryEntry";
import { getAlbumRecipe, getMemory } from "@/features/memorias/memories-api";
import { memoryMetadata, memoryNotFoundMetadata } from "@/features/memorias/meta";
import { noteTarget } from "@/lib/stats";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = await getMemory((await params).slug);
  if (!item) return memoryNotFoundMetadata;
  return memoryMetadata(item, await getAlbumRecipe(item.recipe.slug));
}

/** A memory's own page (PRD-11 §6): the viewer's big card, at the address the viewer shows while open. */
export default async function MemoryPage({ params }: Props) {
  await connection(); // published memories change: render per request
  const item = await getMemory((await params).slug);
  if (!item) notFound();
  return (
    <div className="mx-auto flex w-full max-w-180 flex-col gap-6 px-3 pt-8 pb-20 sm:px-0 sm:pt-12">
      <LiveRefresh subs={[{ collection: "notes", topic: item.id }]} />
      <TrackView target={noteTarget(item)} />
      <h1 className="sr-only">{memoryTitle(item)}</h1>
      <MemoryEntry item={item} large showAlbum />
    </div>
  );
}
