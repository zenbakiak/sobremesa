import type { Metadata } from "next";
import { connection } from "next/server";
import { LiveRefresh } from "@/components/LiveRefresh";
import { Hero } from "@/features/inicio/components/Hero";
import { MemoryRow } from "@/features/memorias/components/MemoryRow";
import { getLatestMemories } from "@/features/memorias/queries";
import { RecipesSection } from "@/features/recetas/components/RecipesSection";
import { getLatestRecipes } from "@/features/recetas/queries";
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
  const [recipes, memories] = await Promise.all([getLatestRecipes(), getLatestMemories()]);
  return (
    <>
      <LiveRefresh subs={[{ collection: "recipes" }, { collection: "notes" }]} />
      <Hero />
      <RecipesSection recipes={recipes} />
      <MemoryRow memories={memories} />
    </>
  );
}
