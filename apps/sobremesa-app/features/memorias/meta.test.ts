import { describe, expect, it } from "vitest";
import { siteOpenGraph } from "@/lib/site-meta";
import { albumMetadata, memoriesMetadata, memoryMetadata } from "./meta";
import type { AlbumRecipe } from "./memories-api";
import { memoryItem, photo } from "@/components/memory/test-items";

const recipe = (over: Partial<AlbumRecipe> = {}): AlbumRecipe => ({
  id: "r1",
  collectionId: "sm_recipes",
  slug: "caldo-de-verduras",
  title: "Caldo de verduras",
  cover: "caldo.jpg",
  ...over,
});

const COVER = "http://127.0.0.1:8090/api/files/sm_recipes/r1/caldo.jpg?thumb=1200x800";

describe("albumMetadata", () => {
  it("titles the album after its recipe and shares the cover, keeping the site's fields", () => {
    const meta = albumMetadata(recipe());
    expect(meta.title).toBe("El álbum de Caldo de verduras");
    expect(meta.alternates?.canonical).toBe("/recetas/caldo-de-verduras/memorias");
    expect(meta.openGraph).toMatchObject({
      siteName: siteOpenGraph.siteName,
      locale: siteOpenGraph.locale,
      url: "/recetas/caldo-de-verduras/memorias",
      title: "El álbum de Caldo de verduras",
      images: [{ url: COVER }],
    });
    expect(meta.twitter).toMatchObject({ card: "summary_large_image" });
  });

  it("shares no image without a cover", () => {
    const meta = albumMetadata(recipe({ cover: "" }));
    expect(meta.openGraph?.images).toBeUndefined();
    expect(meta.twitter).toMatchObject({ card: "summary" });
  });
});

describe("memoriesMetadata", () => {
  it("is Memorias with the site's fields", () => {
    const meta = memoriesMetadata();
    expect(meta.title).toBe("Memorias");
    expect(meta.openGraph).toMatchObject({ siteName: siteOpenGraph.siteName, url: "/memorias" });
  });
});

describe("memoryMetadata", () => {
  it("shares the first photo of a photo set", () => {
    const item = memoryItem({ kind: "photo_set", media: [photo("m1", "La olla"), photo("m2", "El plato")] });
    const meta = memoryMetadata(item, recipe());
    expect(meta.title).toBe("Los domingos de caldo");
    expect(meta.alternates?.canonical).toBe("/memorias/la-olla-verde");
    expect(meta.openGraph).toMatchObject({
      siteName: siteOpenGraph.siteName,
      type: "article",
      images: [{ url: "http://127.0.0.1:8090/api/files/sm_media/m1/m1.jpg", alt: "La olla" }],
    });
  });

  it("shares the recipe's cover for the other kinds, and titles them by kind and signature", () => {
    const meta = memoryMetadata(memoryItem({ kind: "quote", title: "", media: [] }), recipe());
    expect(meta.title).toBe("Frase de Maru Treviño");
    expect(meta.openGraph).toMatchObject({ images: [{ url: COVER }] });
    // A video's file is not an image.
    const video = memoryItem({ kind: "video", media: [photo("v1", "")] });
    expect(memoryMetadata(video, recipe()).openGraph).toMatchObject({ images: [{ url: COVER }] });
  });

  it("shares no image without photo or cover", () => {
    expect(memoryMetadata(memoryItem(), null).openGraph?.images).toBeUndefined();
  });
});
