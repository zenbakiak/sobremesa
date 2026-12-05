import type { MetadataRoute } from "next";
import { legalLinks, SITE_URL } from "@/lib/site-config";

// Only the home page for now; each PRD adds its public pages.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE_URL, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/recetas`, changeFrequency: "daily", priority: 0.8 },
    { url: `${SITE_URL}/buscar`, changeFrequency: "weekly", priority: 0.5 },
    { url: `${SITE_URL}/grafo`, changeFrequency: "weekly", priority: 0.4 },
    { url: `${SITE_URL}/preguntas-frecuentes`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${SITE_URL}/nosotrxs`, changeFrequency: "yearly", priority: 0.3 },
    ...legalLinks.map((l) => ({
      url: `${SITE_URL}${l.href}`,
      changeFrequency: "yearly" as const,
      priority: 0.2,
    })),
  ];
}
