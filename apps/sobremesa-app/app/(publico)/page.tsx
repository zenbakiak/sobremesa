import type { Metadata } from "next";
import { connection } from "next/server";
import { LiveRefresh } from "@/components/LiveRefresh";
import { Hero } from "@/features/inicio/components/Hero";
import { TableQuote } from "@/features/inicio/components/TableQuote";
import { getHeroSlides } from "@/features/inicio/queries";
import { MemoryRow } from "@/features/memorias/components/MemoryRow";
import { getLatestMemories } from "@/features/memorias/queries";
import { RecipesSection } from "@/features/recetas/components/RecipesSection";
import { siteImage, siteOpenGraph, siteTwitter } from "@/lib/site-meta";

export async function generateMetadata(): Promise<Metadata> {
  return {
    alternates: { canonical: "/" },
    openGraph: { ...siteOpenGraph, url: "/", images: [siteImage] },
    twitter: { ...siteTwitter, card: "summary_large_image", images: [siteImage] },
  };
}

export default async function HomePage() {
  await connection(); // published content changes: render per request, never at build time
  const [slides, memories] = await Promise.all([getHeroSlides(), getLatestMemories()]);
  return (
    <>
      {/* The recipes load in the browser (RecipesSection), so a recipe save has nothing here to refresh. */}
      <LiveRefresh subs={[{ collection: "notes" }, { collection: "hero_slides" }]} />
      <Hero slides={slides} />
      <TableQuote />
      <RecipesSection />
      <MemoryRow memories={memories} />
    </>
  );
}
