import { ComingSoon, comingSoonMetadata } from "@/components/ComingSoon";
import { t } from "@/lib/i18n";

// Placeholder until PRD-04 brings the real page.
export const metadata = comingSoonMetadata(t("nav.memories"), t("comingSoon.memories"));

export default function MemoriesPage() {
  return <ComingSoon id="memorias" title={t("nav.memories")} intro={t("comingSoon.memories")} />;
}
