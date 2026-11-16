import Image from "next/image";
import { t } from "@/lib/i18n";
import heroPhoto from "@/public/inicio-hero.webp";

/** Home hero (Figma 247:99755): full-bleed photo, the logo in script and the motto. The photo is built by
 *  scripts/hero.ts; a dark veil and a text shadow keep the white text readable on its light areas.
 *  Height: the frame's 1440 × 756 (52.5vw), but never taller than the screen under the header (10rem). */
export function Hero() {
  return (
    <section className="relative flex min-h-112 items-center justify-center overflow-hidden md:h-[min(52.5vw,calc(100svh-10rem))] md:min-h-0">
      <Image src={heroPhoto} alt="" fill preload sizes="100vw" placeholder="blur" className="object-cover" />
      <div className="absolute inset-0 bg-black/20" />
      <div className="relative flex flex-col items-center px-5 text-center text-white text-shadow-lg">
        <p className="font-logo text-8xl leading-none md:text-logo-hero">{t("site.name")}</p>
        <h1 className="font-titulo text-2xl font-bold italic md:text-4xl">{t("home.title")}</h1>
      </div>
    </section>
  );
}
