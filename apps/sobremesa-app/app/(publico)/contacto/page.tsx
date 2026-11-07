import { ComingSoon, comingSoonMetadata } from "@/components/ComingSoon";
import { t } from "@/lib/i18n";

// Placeholder until PRD-05 brings the real page.
export const metadata = comingSoonMetadata(t("nav.contact"), t("comingSoon.contact"));

export default function ContactPage() {
  return <ComingSoon id="contacto" title={t("nav.contact")} intro={t("comingSoon.contact")} />;
}
