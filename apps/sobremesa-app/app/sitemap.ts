import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-config";

// Only the home page for now; each PRD adds its public pages.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: SITE_URL, changeFrequency: "daily", priority: 1 }];
}
