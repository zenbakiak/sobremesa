import type { MetadataRoute } from "next";
import type { Note, Recipe } from "@sobremesa/shared";
import { serverPb } from "@/lib/pb";
import { SITE_URL } from "@/lib/seo";

export const dynamic = "force-dynamic";

// Published recipes and notes (anonymous client: the API rules hide everything else).
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const recipes = await serverPb().collection("recipes")
    .getFullList<Pick<Recipe, "slug" | "updated">>({ fields: "slug,updated", sort: "-published_at" })
    .catch(() => []);
  const notes = await serverPb().collection("notes")
    .getFullList<Pick<Note, "slug" | "updated">>({ fields: "slug,updated", sort: "-published_at" })
    .catch(() => []);
  return [
    { url: SITE_URL, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/buscar`, changeFrequency: "daily", priority: 0.6 },
    { url: `${SITE_URL}/grafo`, changeFrequency: "weekly", priority: 0.4 },
    { url: `${SITE_URL}/notas`, changeFrequency: "daily", priority: 0.6 },
    ...recipes.map((r) => ({ url: `${SITE_URL}/recetas/${r.slug}`, lastModified: r.updated, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...notes.map((n) => ({ url: `${SITE_URL}/notas/${n.slug}`, lastModified: n.updated, changeFrequency: "weekly" as const, priority: 0.7 })),
  ];
}
