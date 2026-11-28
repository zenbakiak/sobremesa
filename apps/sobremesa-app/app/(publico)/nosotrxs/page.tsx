import type { Metadata } from "next";
import { About } from "@/features/nosotrxs/components/About";
import { carouselPhotos, mainPhoto } from "@/features/nosotrxs/photos";
import { t } from "@/lib/i18n";
import { siteOpenGraph, siteTwitter } from "@/lib/site-meta";

export function generateMetadata(): Metadata {
  const title = t("nav.about");
  const description = t("about.description");
  const { src, width, height } = mainPhoto.src;
  const image = { url: src, width, height, alt: t(mainPhoto.alt) };
  return {
    title,
    description,
    alternates: { canonical: "/nosotrxs" },
    openGraph: { ...siteOpenGraph, title, description, url: "/nosotrxs", images: [image] },
    twitter: { ...siteTwitter, card: "summary_large_image", title, description, images: [image] },
  };
}

// PRD-19 (AboutUs.png): who we are, fixed text and photos (features/nosotrxs/photos.ts); /nuestra-historia lands here.
export default function NosotrxsPage() {
  return <About main={mainPhoto} carousel={carouselPhotos} />;
}
