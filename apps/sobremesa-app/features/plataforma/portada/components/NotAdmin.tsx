import Link from "next/link";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";

/** What anyone but an admin sees in /plataforma/portada: it is for admins (the server refuses their writes anyway). */
export function NotAdmin() {
  return (
    <div className="mx-auto flex w-full max-w-contenido flex-col items-start gap-4 px-5 pt-12 pb-20 md:px-15">
      <h1 className="font-titulo text-3xl font-bold text-cafe italic md:text-5xl">
        {t("heroSlides.notAuthorized")}
      </h1>
      <p className="max-w-2xl text-lg">{t("heroSlides.notAuthorizedBody")}</p>
      <Button asChild variant="secondary" size="lg" className="text-lg">
        <Link href="/">{t("heroSlides.back")}</Link>
      </Button>
    </div>
  );
}
