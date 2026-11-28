"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ClientResponseError } from "pocketbase";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { slideQuery, slidesQuery } from "../queries";
import { SlideForm } from "./SlideForm";

/** /plataforma/portada/new (no `id`): the form of a new slide, after the last one. /plataforma/portada/[id]/editar:
 *  loads the slide, then renders the form once with it. */
export function SlideEditor({ id }: { id?: string }) {
  const slide = useQuery({ ...slideQuery(id ?? ""), enabled: !!id });
  const slides = useQuery({ ...slidesQuery(), enabled: !id });

  if (slide.isError || slides.isError) {
    const missing = slide.error instanceof ClientResponseError && slide.error.status === 404;
    return (
      <div className="flex flex-col items-start gap-4">
        <p role="alert" className="text-lg">
          {t(missing ? "heroSlides.notFound" : "heroSlides.loadError")}
        </p>
        <Button asChild variant="outline">
          <Link href="/plataforma/portada">{t("heroSlides.back")}</Link>
        </Button>
      </div>
    );
  }
  // Not a cached copy: the form takes its values only once.
  if (id ? !slide.isFetchedAfterMount : !slides.data)
    return (
      <p role="status" className="text-lg">
        {t("heroSlides.loading")}
      </p>
    );
  const last = slides.data?.at(-1);
  return <SlideForm key={id ?? "new"} slide={slide.data} nextOrder={last ? last.order + 1 : 0} />;
}
