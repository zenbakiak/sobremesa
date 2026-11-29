import Image from "next/image";
import type { HeroSlide } from "@sobremesa/shared";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { fileUrl } from "@/lib/pb";
import heroPhoto from "@/public/inicio-hero.webp";
import { HeroCarousel } from "./HeroCarousel";
import { SlideContent } from "./SlideContent";

// Height: the frame's 1440 × 756 (52.5vw), but never taller than the screen under the header (10rem).
const frame =
  "relative flex min-h-112 items-center justify-center overflow-hidden md:h-[min(52.5vw,calc(100svh-10rem))] md:min-h-0";

/** Home hero. With active slides (PRD-14, HomeSlide0–2.png), the carousel: each slide's photo covers the whole hero
 *  under a dark veil and its Markdown on top; the page's h1 stays for screen readers. Without slides, the static hero
 *  (Figma 247:99755): full-bleed photo (built by scripts/hero.ts), the logo in script and the motto. */
export function Hero({ slides }: { slides: HeroSlide[] }) {
  if (slides.length)
    return (
      // The perspective is for the slides that enter turning (flip, features/inicio/slides.ts).
      <section
        aria-roledescription={t("home.heroCarousel")}
        aria-label={t("site.name")}
        className={cn(frame, "perspective-distant")}
      >
        <h1 className="sr-only">{t("home.title")}</h1>
        <HeroCarousel
          slides={slides.map((s) => ({
            id: s.id,
            image: fileUrl(s, s.background_image),
            preset: s.preset,
            duration: s.duration,
            content: <SlideContent>{s.content}</SlideContent>,
          }))}
        />
      </section>
    );
  return (
    <section className={frame}>
      <Image src={heroPhoto} alt="" fill preload sizes="100vw" placeholder="blur" className="object-cover" />
      <div className="absolute inset-0 bg-black/20" />
      <div className="relative flex flex-col items-center px-5 text-center text-white text-shadow-lg">
        <p className="font-logo text-8xl leading-none md:text-logo-hero">{t("site.name")}</p>
        <h1 className="font-titulo text-2xl font-bold italic md:text-4xl">{t("home.title")}</h1>
      </div>
    </section>
  );
}
