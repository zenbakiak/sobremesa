import Link from "next/link";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";

/** What anyone but an admin sees in the pages that manage the site (/plataforma/portada, /plataforma/preguntas): they
 *  are for admins (the server refuses their writes anyway). `body` says what is managed there. */
export function NotAdmin({ body = t("heroSlides.notAuthorizedBody") }: { body?: string }) {
  return (
    <div className="mx-auto flex w-full max-w-contenido flex-col items-start gap-4 px-5 pt-12 pb-20 md:px-15">
      <h1 className="font-titulo text-3xl font-bold text-cafe italic md:text-5xl">
        {t("heroSlides.notAuthorized")}
      </h1>
      <p className="max-w-2xl text-lg">{body}</p>
      <Button asChild variant="secondary" size="lg" className="text-lg">
        <Link href="/">{t("heroSlides.back")}</Link>
      </Button>
    </div>
  );
}
