import type { Metadata } from "next";
import { Playfair_Display, Reenie_Beanie } from "next/font/google";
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

export const metadata: Metadata = {
  title: { default: `${t("site.name")} · ${t("site.tagline")}`, template: `%s · ${t("site.name")}` },
  description: t("site.description"),
  metadataBase: new URL(SITE_URL),
  openGraph: siteOpenGraph,
  twitter: siteTwitter,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${reenieBeanie.variable} ${playfairDisplay.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
