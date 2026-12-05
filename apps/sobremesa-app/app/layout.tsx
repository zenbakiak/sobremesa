import type { Metadata } from "next";
import localFont from "next/font/local";
import { Analytics } from "@/features/analitica/components/Analytics";
import { t } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site-config";
import { siteFacebook, siteOpenGraph, siteTwitter } from "@/lib/site-meta";
import { Providers } from "./providers";
import "./globals.css";

// Fonts live in app/fonts (OFL, see app/fonts/README.md) so the build never downloads them from Google.
// Serif families keep the Times New Roman fallback Google Fonts gave them; the rest keep Arial.
const reenieBeanie = localFont({
  src: "./fonts/reenie-beanie/ReenieBeanie.woff2",
  weight: "400",
  variable: "--font-reenie-beanie",
});
// Variable font (400–900) capped at the weights we used from Google: font-bold still renders 600.
const playfairDisplay = localFont({
  src: [
    { path: "./fonts/playfair-display/PlayfairDisplay.woff2", weight: "400 600", style: "normal" },
    { path: "./fonts/playfair-display/PlayfairDisplay-Italic.woff2", weight: "400 600", style: "italic" },
  ],
  adjustFontFallback: "Times New Roman",
  variable: "--font-playfair-display",
});
// Hero, section titles and cards: the variable Playfair with its optical-size axis (set to 12 in globals.css).
const playfair = localFont({
  src: [
    { path: "./fonts/playfair/Playfair.woff2", weight: "300 900", style: "normal" },
    { path: "./fonts/playfair/Playfair-Italic.woff2", weight: "300 900", style: "italic" },
  ],
  adjustFontFallback: "Times New Roman",
  variable: "--font-playfair",
});
// Recipe page hero and body (token --font-receta in globals.css).
const sourceSerif = localFont({
  src: [
    { path: "./fonts/source-serif-4/SourceSerif4.woff2", weight: "200 900", style: "normal" },
    { path: "./fonts/source-serif-4/SourceSerif4-Italic.woff2", weight: "200 900", style: "italic" },
  ],
  adjustFontFallback: "Times New Roman",
  variable: "--font-source-serif",
});

// Account menu (Figma 357:3947; token --font-cuenta in globals.css), recipe steps and the postcard's heading (700).
const poppins = localFont({
  src: [
    { path: "./fonts/poppins/Poppins-Regular.woff2", weight: "400" },
    { path: "./fonts/poppins/Poppins-SemiBold.woff2", weight: "600" },
    { path: "./fonts/poppins/Poppins-Bold.woff2", weight: "700" },
  ],
  variable: "--font-poppins",
});

export const metadata: Metadata = {
  title: { default: `${t("site.name")} · ${t("site.tagline")}`, template: `%s · ${t("site.name")}` },
  description: t("site.description"),
  metadataBase: new URL(SITE_URL),
  openGraph: siteOpenGraph,
  twitter: siteTwitter,
  facebook: siteFacebook(),
};

// Pages may block on their data (cacheComponents, PRD-22): every page renders per request, reading cached data,
// rather than shipping a prerendered shell with Suspense fallbacks.
export const instant = false;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="es"
      className={`${reenieBeanie.variable} ${playfairDisplay.variable} ${playfair.variable} ${sourceSerif.variable} ${poppins.variable}`}
    >
      <body>
        <Providers>{children}</Providers>
        <Analytics />
      </body>
    </html>
  );
}
