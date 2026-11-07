import { ComingSoon, comingSoonMetadata } from "@/components/ComingSoon";
import { t } from "@/lib/i18n";

// Placeholder until PRD-05 brings the real page.
export const metadata = comingSoonMetadata(t("nav.ourStory"), t("comingSoon.ourStory"));

export default function OurStoryPage() {
  return <ComingSoon id="nuestra-historia" title={t("nav.ourStory")} intro={t("comingSoon.ourStory")} />;
}
