// The site's share image (issue #115): what link previews show for pages without a photo of their own (home, /grafo,
// FAQ, legal pages). Drawn like the home's hero: its photo under a dark veil, the white logo and the tagline in
// Playfair bold italic. Served as a PNG by app/compartir.png/route.ts, prerendered at build.
//
// Satori (next/og) reads neither WebP nor woff2 nor CSS variables, so the hero photo is a JPEG crop here
// (background.jpg, 1200×630 of public/inicio-hero.webp), the font a TTF instance (app/fonts/README.md) and the colors
// plain white and black, as in the hero (features/inicio/components/Hero.tsx).

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { t } from "@/lib/i18n";
import { siteImage } from "@/lib/site-meta";

// Synchronous reads (an async one would stop the build from prerendering the route) of literal paths (a variable one
// makes the build trace the whole project into the server's output).
export function shareImage() {
  const background = readFileSync(join(process.cwd(), "lib/share-image/background.jpg")).toString("base64");
  const logo = readFileSync(join(process.cwd(), "public/sobremesa-logo-blanco.png")).toString("base64");
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        backgroundImage: `linear-gradient(rgba(0, 0, 0, 0.35), rgba(0, 0, 0, 0.55)), url(data:image/jpeg;base64,${background})`,
        backgroundSize: "100% 100%",
        color: "white",
      }}
    >
      {/* The logo is 385×112: drawn at twice its size it stays sharp enough at a preview's scale. Satori draws a
          plain <img>; next/image means nothing to it. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`data:image/png;base64,${logo}`} alt={t("site.name")} width={770} height={224} />
      <p
        style={{
          margin: "24px 0 0",
          fontFamily: "Playfair",
          fontStyle: "italic",
          fontWeight: 700,
          fontSize: 56,
          textShadow: "0 4px 12px rgba(0, 0, 0, 0.6)",
        }}
      >
        {t("site.tagline")}
      </p>
    </div>,
    {
      width: siteImage.width,
      height: siteImage.height,
      fonts: [
        {
          name: "Playfair",
          data: readFileSync(join(process.cwd(), "app/fonts/playfair/Playfair-BoldItalic.ttf")),
          style: "italic",
          weight: 700,
        },
      ],
    },
  );
}
