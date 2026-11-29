"use client";

import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { useSession } from "@/lib/session";

/** "Editar perfil", only for the person whose profile it is (the server can't know the session: it lives in the
 *  browser). Never "Agregar receta" here (PRD-17). */
export function EditProfileLink({ id }: { id: string }) {
  const session = useSession();
  if (session?.id !== id) return null;
  return (
    <Link
      href="/cuenta/perfil"
      className={buttonVariants({ variant: "outline", size: "lg", className: "font-cuenta text-base" })}
    >
      {t("perfil.edit")}
    </Link>
  );
}
