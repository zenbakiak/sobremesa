"use client";

import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AccountPage } from "@/features/cuenta/components/AccountPage";
import { t } from "@/lib/i18n";
import { permissions } from "@/lib/roles";
import { useSession } from "@/lib/session";
import { configSections } from "../sections";

/** /plataforma/configuracion (PRD-24, docs/diseno/artefactos/prd-24/Configuracion.dc.html): the title with the
 *  viewer's role and a card per section their role opens; the whole card is the link. Rendered inside
 *  <RequireRole allow="configure">; each section's own layout and the server still refuse the rest. */
export function ConfigIndex() {
  const session = useSession();
  if (!session) return null;
  const sections = configSections.filter((s) => permissions[s.allow](session.role));
  return (
    <AccountPage
      title={t("config.title")}
      intro={t("config.intro")}
      aside={
        <Badge variant="secondary" className="px-3 text-sm">
          {t(`config.role.${session.role}`)}
        </Badge>
      }
    >
      <nav aria-label={t("config.sections")}>
        <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {sections.map(({ href, title, description, Icon }) => (
            <li key={href} className="flex">
              <Link
                href={href}
                className="flex min-h-50 w-full flex-col gap-3 rounded-lg border border-border bg-card p-7 transition-[translate,border-color] hover:border-cafe/65 motion-safe:hover:-translate-y-0.5"
              >
                <span className="inline-flex size-12 items-center justify-center rounded-full bg-muted text-cafe">
                  <Icon aria-hidden className="size-6" />
                </span>
                <h2 className="font-titulo text-tarjeta font-semibold text-cafe italic">{t(title)}</h2>
                <p className="flex-1">{t(description)}</p>
                <span className="inline-flex items-center gap-2 font-medium text-secondary">
                  {t("config.open")}
                  <ArrowRightIcon aria-hidden className="size-4" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </AccountPage>
  );
}
