// Metadata of /grafo for shared links. Pure.

import type { Metadata } from "next";
import { t } from "@/lib/i18n";
import { siteImage, siteOpenGraph, siteTwitter } from "@/lib/site-meta";

export function graphMetadata(): Metadata {
  const title = t("graph.title");
  const description = t("graph.description");
  return {
    title,
    description,
    alternates: { canonical: "/grafo" },
    openGraph: { ...siteOpenGraph, url: "/grafo", title, description, images: [siteImage] },
    twitter: { ...siteTwitter, card: "summary_large_image", title, description, images: [siteImage] },
  };
}
