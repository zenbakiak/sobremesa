import type { StaticImageData } from "next/image";
import carrusel1 from "@/public/nosotrxs-carrusel-1.webp";
import carrusel2 from "@/public/nosotrxs-carrusel-2.webp";
import main from "@/public/nosotrxs-main.webp";

/** A photo of /nosotrxs: the image (built by scripts/nosotrxs.ts) and the key of its alt in messages/es.json. */
export type AboutPhoto = { src: StaticImageData; alt: string };

/** The big photo under the first paragraph. */
export const mainPhoto: AboutPhoto = { src: main, alt: "about.mainAlt" };

/** The carousel under the second paragraph, in order: a new photo is its file in public/ and one line here. */
export const carouselPhotos: AboutPhoto[] = [
  { src: carrusel1, alt: "about.carousel1Alt" },
  { src: carrusel2, alt: "about.carousel2Alt" },
];
