// Metadata of the album pages for shared links (Open Graph, Twitter). Pure; tested in meta.test.ts.

import type { Metadata } from "next";
import type { MemoryItem } from "@sobremesa/shared";
import { t } from "@/lib/i18n";
import { fileUrl } from "@/lib/pb";
import { siteOpenGraph, siteTwitter } from "@/lib/site-meta";
import { albumHref, memoryDescription, memoryPath, memoryTitle } from "./album";
import { entryKind, mediaSrc } from "@/components/memory/entry";
import type { AlbumRecipe } from "./memories-api";

type Image = { url: string; width?: number; height?: number; alt: string };

/** The recipe's cover at 1200×800 (a size the server keeps), or none. */
const coverImage = (r: AlbumRecipe): Image | undefined =>
  r.cover ? { url: fileUrl(r, r.cover, "1200x800"), width: 1200, height: 800, alt: r.title } : undefined;

function shared(url: string, title: string, description: string, image: Image | undefined): Metadata {
  const images = image ? [image] : undefined;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { ...siteOpenGraph, url, title, description, images },
    twitter: { ...siteTwitter, card: image ? "summary_large_image" : "summary", title, description, images },
  };
}

/** /recetas/<slug>/memorias: "El álbum de <receta>", with the recipe's cover. Every filter shares one canonical. */
export const albumMetadata = (r: AlbumRecipe) =>
  shared(
    albumHref(r.slug),
    t("album.title", { recipe: r.title }),
    t("album.description", { recipe: r.title }),
    coverImage(r),
  );

/** /memorias. */
export const memoriesMetadata = () =>
  shared("/memorias", t("memories.title"), t("memories.intro"), undefined);

/** /memorias/<slug>: its title (or kind and signature), its first photo or illustration, else the recipe's cover. */
export function memoryMetadata(item: MemoryItem, recipe: AlbumRecipe | null): Metadata {
  const kind = entryKind(item);
  const first = kind === "photo_set" || kind === "illustration_set" ? item.media[0] : undefined;
  const image = first
    ? { url: mediaSrc(first.url), alt: first.alt || memoryTitle(item) }
    : recipe
      ? coverImage(recipe)
      : undefined;
  const meta = shared(memoryPath(item.slug), memoryTitle(item), memoryDescription(item), image);
  return {
    ...meta,
    openGraph: {
      ...meta.openGraph,
      type: "article",
      publishedTime: item.published_at.replace(" ", "T") || undefined,
    },
  };
}

export const memoryNotFoundMetadata: Metadata = { title: t("album.notFound"), robots: { index: false } };
