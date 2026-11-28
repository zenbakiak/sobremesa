"use client";

import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { Faq } from "@sobremesa/shared";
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
import { FAQS_KEY, deleteFaq } from "../queries";

/** A row of the list: the question, its order and whether it shows, with Editar and Borrar (asks first). */
export function FaqItem({ faq }: { faq: Faq }) {
  const queryClient = useQueryClient();
  const remove = useMutation({
    mutationFn: () => deleteFaq(faq.id),
    onSuccess: () => {
      toast.success(t("faqAdmin.deleted"));
      return queryClient.invalidateQueries({ queryKey: FAQS_KEY });
    },
    onError: (err) => toast.error(t("faqAdmin.deleteError"), { description: err.message }),
  });
  const q = faq.question;

  return (
    <li className="flex flex-col gap-4 border-b py-5 sm:flex-row sm:items-center">
      <div className="flex flex-1 flex-col gap-2">
        <h3 className="text-lg font-semibold">{q}</h3>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-base">
          <dl className="flex gap-2">
            <dt className="text-muted-foreground">{t("faqAdmin.order")}</dt>
            <dd>{faq.order}</dd>
          </dl>
          <Badge variant={faq.active ? "secondary" : "outline"} className="text-sm">
            {t(faq.active ? "faqAdmin.isActive" : "faqAdmin.isInactive")}
          </Badge>
        </div>
      </div>
      <div className="flex gap-2">
        <Button asChild variant="outline">
          <Link href={`/plataforma/preguntas/${faq.id}/editar`} aria-label={t("faqAdmin.editOf", { q })}>
            {t("faqAdmin.edit")}
          </Link>
        </Button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              type="button"
              variant="outline"
              disabled={remove.isPending}
              aria-label={t("faqAdmin.deleteOf", { q })}
            >
              {t("faqAdmin.delete")}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t("faqAdmin.deleteTitle")}</AlertDialogTitle>
              <AlertDialogDescription>{t("faqAdmin.deleteBody", { q })}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("faqAdmin.cancel")}</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={() => remove.mutate()}>
                {t("faqAdmin.deleteConfirm")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </li>
  );
}
