import Link from "next/link";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { CONTACT_HREF } from "@/lib/site-config";

/** What a `reader` sees in /plataforma instead of lists and forms: they can't publish yet. */
export function ReaderNotice() {
  return (
    <div className="contenedor flex flex-col items-start gap-4 pt-12 pb-20">
      <h1 className="font-titulo text-3xl font-bold text-cafe italic md:text-5xl">
        {t("platform.readerTitle")}
      </h1>
      <p className="max-w-2xl text-lg">{t("platform.readerBody")}</p>
      <Button asChild variant="secondary" size="lg">
        <Link href={CONTACT_HREF}>{t("platform.contact")}</Link>
      </Button>
    </div>
  );
}
