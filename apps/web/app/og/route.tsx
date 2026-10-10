import { ogCard } from "@/lib/og-card";
import { t } from "@/lib/i18n";
import { SITE_URL } from "@/lib/seo";

// GET /og: the site's share image (home and pages without their own).
export function GET() {
  return ogCard({ kicker: "Laboratorio Social LabNL", title: t("site.name"), subtitle: t("site.tagline"), footer: new URL(SITE_URL).host });
}
