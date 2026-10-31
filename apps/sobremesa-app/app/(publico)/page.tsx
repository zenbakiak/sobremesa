import type { Metadata } from "next";
import { connection } from "next/server";
import { LiveRefresh } from "@/components/LiveRefresh";
import { Hero } from "@/features/inicio/components/Hero";
import { MemoryRow } from "@/features/memorias/components/MemoryRow";
import { getLatestMemories } from "@/features/memorias/queries";
import { RecipesSection } from "@/features/recetas/components/RecipesSection";
import { getLatestRecipes } from "@/features/recetas/queries";
import { t } from "@/lib/i18n";
import { siteOpenGraph, siteTwitter } from "@/lib/site-meta";

export async function generateMetadata(): Promise<Metadata> {
  const image = { url: "/inicio-hero.webp", width: 1600, height: 1067, alt: t("home.title") };
  return {
    alternates: { canonical: "/" },
    openGraph: { ...siteOpenGraph, url: "/", images: [image] },
    twitter: { ...siteTwitter, card: "summary_large_image", images: [image] },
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
