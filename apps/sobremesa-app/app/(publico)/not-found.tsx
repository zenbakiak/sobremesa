import type { Metadata } from "next";
import { NotFound } from "@/features/errores/components/NotFound";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("notFound.metaTitle"), robots: { index: false } };

// notFound() in this group renders inside its layout, which already draws the site's shell (app/not-found.tsx adds it
// for unmatched URLs).
export default function NotFoundPage() {
  return <NotFound />;
}
