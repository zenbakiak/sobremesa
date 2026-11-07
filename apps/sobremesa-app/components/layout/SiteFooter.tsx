import Image from "next/image";
import Link from "next/link";
import { t } from "@/lib/i18n";
import { footerColumns } from "@/lib/site-config";

// Figma 337:5843. The table illustration (scripts/talavera-mesa.ts) fills the bottom; its empty top-left corner
// sits under the text on wide screens, so it lets clicks through to the links it overlaps.
export function SiteFooter() {
  return (
    <footer className="flex flex-col text-muted-foreground">
      <div className="mx-auto flex w-full max-w-contenido flex-col items-center gap-12 px-5 pt-16 lg:flex-row lg:items-start lg:gap-46.75 lg:pt-28 lg:pl-32">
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
