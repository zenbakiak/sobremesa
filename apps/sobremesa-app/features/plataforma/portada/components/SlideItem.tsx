"use client";

import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { HeroSlide } from "@sobremesa/shared";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { fileUrl } from "@/lib/pb";
import { SLIDES_KEY, deleteSlide } from "../queries";

/** A row of the list: the background's thumb, the slide's number (its place on the home), order, transition,
 *  duration and whether it shows, with Editar and Borrar (asks first). */
export function SlideItem({ slide, n }: { slide: HeroSlide; n: number }) {
  const queryClient = useQueryClient();
  const remove = useMutation({
    mutationFn: () => deleteSlide(slide.id),
    onSuccess: () => {
      toast.success(t("heroSlides.deleted"));
      return queryClient.invalidateQueries({ queryKey: SLIDES_KEY });
    },
    onError: (err) => toast.error(t("heroSlides.deleteError"), { description: err.message }),
  });
  const title = t("heroSlides.slide", { n });

  return (
    <li className="flex flex-col gap-4 border-b py-5 sm:flex-row sm:items-center">
      {/* eslint-disable-next-line @next/next/no-img-element -- PocketBase thumbs, not optimizable */}
      <img
        src={fileUrl(slide, slide.background_image, "400x0")}
        alt={t("heroSlides.thumbAlt", { n })}
        className="aspect-video w-full rounded-md object-cover sm:w-48"
      />
      <div className="flex flex-1 flex-col gap-2">
        <h2 className="font-titulo text-xl font-bold text-cafe">{title}</h2>
        <dl className="flex flex-wrap gap-x-6 gap-y-1 text-base">
          <div className="flex gap-2">
            <dt className="text-muted-foreground">{t("heroSlides.order")}</dt>
            <dd>{slide.order}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="text-muted-foreground">{t("heroSlides.preset")}</dt>
            <dd>{t(`heroSlides.preset.${slide.preset}`)}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="text-muted-foreground">{t("heroSlides.durationShort")}</dt>
            <dd>{t("heroSlides.durationValue", { n: slide.duration })}</dd>
          </div>
        </dl>
        <Badge variant={slide.active ? "secondary" : "outline"} className="text-sm">
          {t(slide.active ? "heroSlides.isActive" : "heroSlides.isInactive")}
        </Badge>
      </div>
      <div className="flex gap-2">
        <Button asChild variant="outline">
          <Link href={`/plataforma/portada/${slide.id}/editar`} aria-label={t("heroSlides.editOf", { n })}>
            {t("heroSlides.edit")}
          </Link>
        </Button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              type="button"
              variant="outline"
              disabled={remove.isPending}
              aria-label={t("heroSlides.deleteOf", { n })}
            >
              {t("heroSlides.delete")}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t("heroSlides.deleteTitle", { n })}</AlertDialogTitle>
              <AlertDialogDescription>{t("heroSlides.deleteBody")}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("heroSlides.cancel")}</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={() => remove.mutate()}>
                {t("heroSlides.deleteConfirm")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </li>
  );
}
