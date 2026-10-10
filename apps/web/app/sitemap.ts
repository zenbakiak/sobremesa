import type { MetadataRoute } from "next";
import type { Recipe } from "@sobremesa/shared";
import { serverPb } from "@/lib/pb";
import { SITE_URL } from "@/lib/seo";

export const dynamic = "force-dynamic";

// Published recipes (anonymous client: the API rules hide everything else).
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const recipes = await serverPb().collection("recipes")
    .getFullList<Pick<Recipe, "slug" | "updated">>({ fields: "slug,updated", sort: "-published_at" })
    .catch(() => []);
  return [
    { url: SITE_URL, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/buscar`, changeFrequency: "daily", priority: 0.6 },
    { url: `${SITE_URL}/grafo`, changeFrequency: "weekly", priority: 0.4 },
    ...recipes.map((r) => ({ url: `${SITE_URL}/recetas/${r.slug}`, lastModified: r.updated, changeFrequency: "weekly" as const, priority: 0.8 })),
  ];
}
