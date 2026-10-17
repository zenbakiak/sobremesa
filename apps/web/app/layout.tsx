import type { Metadata } from "next";
import Link from "next/link";
import { t, locale } from "@/lib/i18n";
import { SITE_URL } from "@/lib/seo";
import { siteOpenGraph, siteTwitter } from "@/lib/site-meta";
import UserMenu from "@/components/UserMenu";
import "./globals.css";

// Defaults for every page; pages override title, description, canonical and images.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${t("site.name")} · ${t("site.tagline")}`, template: `%s · ${t("site.name")}` },
  description: t("site.description"),
  applicationName: t("site.name"),
  openGraph: siteOpenGraph,
  twitter: siteTwitter,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={locale}>
      <body>
        <header className="site-header">
          <Link href="/" className="brand">{t("site.name")}</Link>
          <nav>
            <Link href="/buscar">{t("nav.recipes")}</Link>
            <Link href="/notas">{t("nav.notes")}</Link>
            <Link href="/grafo">{t("nav.graph")}</Link>
            <UserMenu />
          </nav>
        </header>
        <main>{children}</main>
        <footer className="site-footer">{t("site.footer")}</footer>
      </body>
    </html>
  );
}
