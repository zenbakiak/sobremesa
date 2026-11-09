import { ComingSoon, comingSoonMetadata } from "@/components/ComingSoon";
import { t } from "@/lib/i18n";

// Placeholder until PRD-05 brings the real page.
export const metadata = comingSoonMetadata(t("nav.faq"), t("comingSoon.faq"));

export default function FaqPage() {
  return <ComingSoon id="preguntas-frecuentes" title={t("nav.faq")} intro={t("comingSoon.faq")} />;
}
