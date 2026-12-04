import Link from "next/link";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";

/** What an author sees in /plataforma/moderacion instead of the queue: it is for editors. */
export function NotAuthorized() {
  return (
    <div className="contenedor flex flex-col items-start gap-4 pt-12 pb-20">
      <h1 className="font-titulo text-3xl font-bold text-cafe italic md:text-5xl">
        {t("moderation.notAuthorized")}
      </h1>
      <p className="max-w-2xl text-lg">{t("moderation.notAuthorizedBody")}</p>
      <Button asChild variant="secondary" size="lg">
        <Link href="/plataforma/recetas">{t("account.recipes")}</Link>
      </Button>
    </div>
  );
}
