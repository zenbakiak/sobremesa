import Image from "next/image";
import Link from "next/link";
import { t, tAround } from "@/lib/i18n";
import { footerColumns, LABNL_HREF, legalLinks } from "@/lib/site-config";

// Figma 337:5843. The table illustration (scripts/talavera-mesa.ts) fills the bottom; its empty top-left corner
// sits under the text on wide screens, so it lets clicks through to the links it overlaps.
export function SiteFooter() {
  const [creditBefore, creditAfter] = tAround("footer.credit", "link");
  return (
    <footer className="flex flex-col text-muted-foreground">
      <div className="contenedor flex flex-col items-center gap-12 pt-16 lg:flex-row lg:items-start lg:gap-24 lg:pt-28">
        <div className="flex w-60.5 flex-col items-center gap-8 text-center">
          <Link href="/" className="font-logo text-logo-lg">
            {t("site.name")}
          </Link>
          <p className="font-medium italic">{t("site.motto")}</p>
        </div>
        <div className="flex flex-col gap-10 sm:flex-row sm:gap-8.25">
          {footerColumns.map((col) => (
            <section key={col.title} aria-labelledby={col.title} className="w-46">
              <h2 id={col.title} className="text-lg font-semibold">
                {t(col.title)}
              </h2>
              <hr className="mt-1 w-15.25 border-muted-foreground" />
              <ul className="mt-4 flex flex-col gap-2.5 text-sm">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="hover:underline">
                      {t(l.label)}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
      {/* The bottom strip: the credit line (issue #92) and the legal pages (issue #91), one under the other on
          phones and side by side on wide screens. */}
      <div className="contenedor flex flex-col items-center gap-x-8 gap-y-4 pt-12 text-center text-sm text-cafe lg:flex-row lg:flex-wrap lg:pt-16 lg:text-left">
        <p>
          {creditBefore}
          <a
            href={LABNL_HREF}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-4"
          >
            {t("footer.labnl")} <span className="sr-only">{t("ui.opensInNewTab")}</span>
          </a>
          {creditAfter}
        </p>
        <nav aria-label={t("footer.legal")}>
          <ul className="flex flex-wrap justify-center gap-x-6 gap-y-2">
            {legalLinks.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="underline-offset-4 hover:underline">
                  {t(l.label)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <Image
        src="/talavera-mesa.png"
        width={2882}
        height={653}
        alt=""
        sizes="100vw"
        className="pointer-events-none mt-8 h-auto w-full lg:-mt-24"
      />
    </footer>
  );
}
