import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { SectionHeading } from "./SectionHeading";

/** Metadata of a section that is not ready yet: followed but kept out of the index (and of the sitemap). */
export function comingSoonMetadata(title: string, intro: string): Metadata {
  return { title, description: intro, robots: { index: false, follow: true } };
}

/** Placeholder for the sections the menu and footer already link to (/memorias, /nuestra-historia…) until their
 *  PRD lands: the section title, a short intro and the way back to the recipes. */
export function ComingSoon({ id, title, intro }: { id: string; title: string; intro: string }) {
  return (
    <div className="mx-auto flex w-full max-w-contenido flex-col gap-10 px-5 pt-12 pb-20 md:px-15">
      <SectionHeading as="h1" id={id} title={title} subtitle={intro} />
      <div className="flex flex-wrap items-center gap-6">
        <Button asChild size="lg">
          <Link href="/recetas">{t("comingSoon.explore")}</Link>
        </Button>
        <Link href="/" className="text-lg hover:underline">
          {t("comingSoon.home")}
        </Link>
      </div>
    </div>
  );
}
