import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import table from "@/public/faq-mesa.webp";

/** The site's 404 (app/not-found.tsx): the long table that winds off into the distance, the title and the way back
 *  home or to the recipes. On phones the drawing goes on top, smaller. */
export function NotFound() {
  return (
    <div className="contenedor pt-12 pb-20">
      <div className="flex flex-col items-center gap-10 lg:grid lg:grid-cols-12 lg:gap-14">
        <div className="flex flex-col gap-6 lg:order-1 lg:col-span-5">
          <h1 className="font-titulo text-titulo-seccion font-bold text-cafe lg:text-6xl">
            {t("notFound.title")}
          </h1>
          <p className="text-lg italic">{t("notFound.text")}</p>
          <p className="text-muted-foreground">{t("notFound.code")}</p>
          <div className="mt-4 flex flex-wrap gap-4">
            <Button size="lg" asChild>
              <Link href="/">{t("notFound.home")}</Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="/recetas">{t("notFound.recipes")}</Link>
            </Button>
          </div>
        </div>
        <Image
          src={table}
          alt={t("notFound.tableAlt")}
          sizes="(min-width: 64rem) 38rem, 60vw"
          preload
          className="order-first h-auto w-3/5 max-w-80 lg:order-2 lg:col-span-6 lg:col-start-7 lg:w-full lg:max-w-152 lg:justify-self-center"
        />
      </div>
    </div>
  );
}
