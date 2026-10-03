import type { Metadata } from "next";
import Link from "next/link";
import { t, locale } from "@/lib/i18n";
import UserMenu from "@/components/UserMenu";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: t("site.name"), template: `%s · ${t("site.name")}` },
  description: t("site.tagline"),
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={locale}>
      <body>
        <header className="site-header">
          <Link href="/" className="brand">{t("site.name")}</Link>
          <nav>
            <Link href="/buscar">{t("nav.recipes")}</Link>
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
