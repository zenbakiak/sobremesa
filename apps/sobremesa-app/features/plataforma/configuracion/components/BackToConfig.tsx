import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { t } from "@/lib/i18n";

/** "Volver a Configuración", above the title of each section of the Configuración index (PRD-24). */
export function BackToConfig() {
  return (
    <Link
      href="/plataforma/configuracion"
      className="inline-flex min-h-11 items-center gap-2 self-start text-lg underline underline-offset-4"
    >
      <ArrowLeftIcon aria-hidden className="size-4" />
      {t("config.back")}
    </Link>
  );
}
