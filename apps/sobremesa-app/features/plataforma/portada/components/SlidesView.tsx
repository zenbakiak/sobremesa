"use client";

import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { useLive } from "@/lib/live";
import { SLIDES_KEY, slidesQuery } from "../queries";
import { SlideItem } from "./SlideItem";

/** /plataforma/portada: every slide in the order the home shows them, and the way to a new one. Refreshes itself
 *  when a slide changes elsewhere. */
export function SlidesView() {
  const queryClient = useQueryClient();
  const slides = useQuery(slidesQuery());
  useLive([{ collection: "hero_slides" }], () => queryClient.invalidateQueries({ queryKey: SLIDES_KEY }));

  return (
    <div className="flex flex-col gap-6">
      <Button asChild variant="secondary" size="lg" className="self-start text-base">
        <Link href="/plataforma/portada/new">
          <PlusIcon aria-hidden />
          {t("heroSlides.new")}
        </Link>
      </Button>
      {slides.isError ? (
        <p role="alert" className="text-lg">
          {t("heroSlides.loadError")}
        </p>
      ) : !slides.data ? (
        <p role="status" className="text-lg">
          {t("heroSlides.loading")}
        </p>
      ) : slides.data.length === 0 ? (
        <p className="text-lg">{t("heroSlides.empty")}</p>
      ) : (
        <ul className="flex flex-col border-t">
          {slides.data.map((slide, i) => (
            <SlideItem key={slide.id} slide={slide} n={i + 1} />
          ))}
        </ul>
      )}
    </div>
  );
}
