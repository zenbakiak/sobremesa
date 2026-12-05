import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { LiveRefresh } from "@/components/LiveRefresh";
import { LegalArticle } from "@/features/legal/components/LegalArticle";
import { legalMetadata } from "@/features/legal/legal";
import { getLegalPage } from "@/features/legal/queries";

const SLUG = "terminos-y-condiciones";

export async function generateMetadata(): Promise<Metadata> {
  await connection(); // as the page: never read at build time, when PocketBase may not be there
  return legalMetadata(await getLegalPage(SLUG));
}

// Issue #91: the text admins write at /plataforma/legales.
export default async function TermsPage() {
  await connection(); // admins edit the text: render per request, never at build time
  const page = await getLegalPage(SLUG);
  if (!page) notFound();
  return (
    <>
      <LiveRefresh subs={[{ collection: "legal_pages", topic: page.id }]} />
      <LegalArticle page={page} />
    </>
  );
}
