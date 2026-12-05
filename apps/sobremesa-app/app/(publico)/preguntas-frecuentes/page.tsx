import type { Metadata } from "next";
import { connection } from "next/server";
import { LiveRefresh } from "@/components/LiveRefresh";
import { FaqContact } from "@/features/preguntas/components/FaqContact";
import { FaqHero } from "@/features/preguntas/components/FaqHero";
import { FaqNav } from "@/features/preguntas/components/FaqNav";
import { FaqSections } from "@/features/preguntas/components/FaqSections";
import { getFaqGroups } from "@/features/preguntas/queries";
import { faqJsonLd } from "@/lib/faqs";
import { t } from "@/lib/i18n";
import { jsonLdScript } from "@/lib/seo";
import { siteImage, siteOpenGraph, siteTwitter } from "@/lib/site-meta";

export async function generateMetadata(): Promise<Metadata> {
  const title = t("nav.faq");
  const description = t("faq.description");
  return {
    title,
    description,
    alternates: { canonical: "/preguntas-frecuentes" },
    openGraph: { ...siteOpenGraph, title, description, url: "/preguntas-frecuentes", images: [siteImage] },
    twitter: { ...siteTwitter, card: "summary_large_image", title, description, images: [siteImage] },
  };
}

// PRD-16 (FAQContact.png): hero, the questions by category with their side menu, and the contact (/contacto lands
// here, next.config.ts), over faint tiles.
export default async function FaqPage() {
  await connection(); // admins edit the questions: render per request, never at build time
  const groups = await getFaqGroups();
  return (
    <div className="faq-fondo">
      {!!groups?.length && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdScript(faqJsonLd(groups)) }}
        />
      )}
      <LiveRefresh subs={[{ collection: "faqs" }, { collection: "faq_categories" }]} />
      <div className="contenedor flex flex-col gap-16 pt-12 pb-20 lg:gap-30">
        <FaqHero />
        <div className="flex flex-col gap-10 lg:flex-row lg:gap-0 lg:pl-6">
          <FaqNav groups={groups ?? []} />
          <FaqSections groups={groups} />
        </div>
        <FaqContact />
      </div>
    </div>
  );
}
