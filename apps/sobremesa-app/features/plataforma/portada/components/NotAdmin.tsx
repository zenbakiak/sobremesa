import Link from "next/link";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";

/** What someone without the role sees in the pages that manage the site (Configuración and its sections, PRD-24): the
 *  server refuses their writes anyway. `body` says what is managed there and who may. */
export function NotAdmin({ body = t("heroSlides.notAuthorizedBody") }: { body?: string }) {
  return (
    <div className="contenedor flex flex-col items-start gap-4 pt-12 pb-20">
      <h1 className="font-titulo text-3xl font-bold text-cafe italic md:text-5xl">
        {t("heroSlides.notAuthorized")}
      </h1>
      <p className="max-w-2xl text-lg">{body}</p>
      <Button asChild variant="secondary" size="lg">
        <Link href="/">{t("heroSlides.back")}</Link>
      </Button>
    </div>
  );
}
