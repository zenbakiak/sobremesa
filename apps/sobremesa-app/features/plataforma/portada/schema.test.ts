import type { HeroSlide } from "@sobremesa/shared";
import { describe, expect, it } from "vitest";
import es from "@/messages/es.json";
import { HERO_PRESETS, slideFormData, slideSchema, slideValues } from "./schema";

const image = (size: number, type = "image/webp") => new File([new Uint8Array(size)], "fondo.webp", { type });
const valid = { content: "### Hola", preset: "zoom", duration: 5000, order: 0, active: true } as const;

const errors = (hasImage: boolean, values: object) => {
  const res = slideSchema(hasImage).safeParse(values);
  return res.success ? {} : Object.fromEntries(res.error.issues.map((i) => [i.path.join("."), i.message]));
};

describe("slideSchema", () => {
  it("asks a new slide for its background; a stored one keeps it", () => {
    expect(errors(false, valid)).toEqual({ background_image: es["heroSlides.imageRequired"] });
    expect(errors(false, { ...valid, background_image: image(1000) })).toEqual({});
    expect(errors(true, valid)).toEqual({});
  });

  it("refuses an image over 2 MB or of another type", () => {
    expect(errors(true, { ...valid, background_image: image(2 * 1024 * 1024 + 1) })).toEqual({
      background_image: es["heroSlides.imageTooBig"],
    });
    expect(errors(true, { ...valid, background_image: image(10, "image/gif") })).toEqual({
      background_image: es["images.type"],
    });
  });

  it("asks for a whole duration of 1000 ms or more and a whole order", () => {
    expect(errors(true, { ...valid, duration: 999 })).toHaveProperty("duration");
    expect(errors(true, { ...valid, duration: Number.NaN })).toHaveProperty("duration");
    expect(errors(true, { ...valid, order: 1.5 })).toHaveProperty("order");
    expect(errors(true, { ...valid, order: -3 })).toEqual({});
  });

  it("offers the thirteen presets in order, each with its label", () => {
    expect(HERO_PRESETS).toEqual([
      "fade",
      "slide-left",
      "slide-right",
      "slide-up",
      "slide-down",
      "zoom",
      "zoom-out",
      "ken-burns",
      "blur",
      "wipe",
      "circle",
      "flip",
      "rise",
    ]);
    for (const preset of HERO_PRESETS) expect(es).toHaveProperty([`heroSlides.preset.${preset}`]);
  });

  it("only takes the thirteen presets", () => {
    expect(errors(true, { ...valid, preset: "spin" })).toHaveProperty("preset");
    for (const preset of HERO_PRESETS) expect(errors(true, { ...valid, preset })).toEqual({});
  });
});

describe("slideValues", () => {
  it("starts a new slide fading for 5 s, active, after the last order", () => {
    expect(slideValues(undefined, 3)).toEqual({
      content: "",
      preset: "fade",
      duration: 5000,
      order: 3,
      active: true,
    });
  });

  it("takes a stored slide's fields, and fades for a preset this web doesn't know", () => {
    const slide = {
      content: "# Hola",
      preset: "spin",
      duration: 7000,
      order: 2,
      active: false,
    } as unknown as HeroSlide;
    expect(slideValues(slide)).toEqual({
      content: "# Hola",
      preset: "fade",
      duration: 7000,
      order: 2,
      active: false,
    });
  });
});

describe("slideFormData", () => {
  it("sends every field and the background only when one was picked, never the author", () => {
    const body = slideFormData({ ...valid, active: false });
    expect(Object.fromEntries(body)).toEqual({
      content: "### Hola",
      preset: "zoom",
      duration: "5000",
      order: "0",
      active: "false",
    });
    const file = image(10);
    expect(slideFormData({ ...valid, background_image: file }).get("background_image")).toBe(file);
  });
});
