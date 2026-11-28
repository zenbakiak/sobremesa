import type { Media } from "@sobremesa/shared";
import { describe, expect, it } from "vitest";
import { storyPhotos } from "./story";

const recipe = {
  id: "r1",
  collectionId: "sm_recipes",
  title: "Pozole rojo",
  family_photo: "familia.jpg",
  manuscript_photo: "libreta.jpg",
};
const media = (id: string, description = "") =>
  ({ id, collectionId: "sm_media", file: `${id}.webp`, description }) as Media;

describe("storyPhotos", () => {
  it("puts the family first, then the manuscript, then the extra photos, each with its alt", () => {
    const photos = storyPhotos(recipe, [media("m1", "  La abuela en Linares "), media("m2")]);
    expect(photos.map((p) => p.alt)).toEqual([
      "Foto de la familia que compartió Pozole rojo",
      "Manuscrito original de Pozole rojo",
      "La abuela en Linares",
      "Foto 2 de la historia de Pozole rojo",
    ]);
    expect(photos[0].src).toMatch(/\/api\/files\/sm_recipes\/r1\/familia\.jpg$/);
    expect(photos[2].src).toMatch(/\/api\/files\/sm_media\/m1\/m1\.webp$/);
  });

  it("skips the photos the recipe lacks", () => {
    const photos = storyPhotos({ ...recipe, family_photo: "" }, [media("m1")]);
    expect(photos.map((p) => p.key)).toEqual(["libreta.jpg", "m1"]);
    expect(storyPhotos({ ...recipe, family_photo: "", manuscript_photo: "" }, [])).toEqual([]);
  });
});
