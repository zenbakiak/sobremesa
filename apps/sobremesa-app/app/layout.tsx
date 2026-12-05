import type { Metadata } from "next";
import { Playfair, Playfair_Display, Poppins, Reenie_Beanie, Source_Serif_4 } from "next/font/google";
import { Analytics } from "@/features/analitica/components/Analytics";
import { t } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site-config";
import { siteOpenGraph, siteTwitter } from "@/lib/site-meta";
import { Providers } from "./providers";
import "./globals.css";

const reenieBeanie = Reenie_Beanie({ weight: "400", subsets: ["latin"], variable: "--font-reenie-beanie" });
const playfairDisplay = Playfair_Display({
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-playfair-display",
});
// Hero, section titles and cards: the variable Playfair with its optical-size axis (set to 12 in globals.css).
const playfair = Playfair({
  style: ["normal", "italic"],
  subsets: ["latin"],
  axes: ["opsz"],
  variable: "--font-playfair",
});
// Recipe page hero and body (token --font-receta in globals.css).
const sourceSerif = Source_Serif_4({
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-source-serif",
});

// Account menu (Figma 357:3947; token --font-cuenta in globals.css), recipe steps and the postcard's heading (700).
const poppins = Poppins({ weight: ["400", "600", "700"], subsets: ["latin"], variable: "--font-poppins" });

export const metadata: Metadata = {
  title: { default: `${t("site.name")} · ${t("site.tagline")}`, template: `%s · ${t("site.name")}` },
  description: t("site.description"),
  metadataBase: new URL(SITE_URL),
  openGraph: siteOpenGraph,
  twitter: siteTwitter,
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
