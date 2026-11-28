"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { FaqCategory } from "@sobremesa/shared";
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
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { faqErrors } from "../errors";
import { CATEGORIES_KEY, deleteCategory } from "../queries";

/** Borrar of a category, after asking. The server refuses it while the category has questions: its reason shows. */
export function DeleteCategory({ category }: { category: FaqCategory }) {
  const queryClient = useQueryClient();
  const remove = useMutation({
    mutationFn: () => deleteCategory(category.id),
    onSuccess: () => {
      toast.success(t("faqAdmin.categoryDeleted"));
      return queryClient.invalidateQueries({ queryKey: CATEGORIES_KEY });
    },
    onError: (err) =>
      toast.error(t("faqAdmin.categoryDeleteError"), { description: faqErrors(err, []).form }),
  });
  const name = category.name;

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          disabled={remove.isPending}
          aria-label={t("faqAdmin.deleteCategoryOf", { name })}
        >
          {t("faqAdmin.delete")}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("faqAdmin.deleteCategoryTitle", { name })}</AlertDialogTitle>
          <AlertDialogDescription>{t("faqAdmin.deleteCategoryBody")}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("faqAdmin.cancel")}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={() => remove.mutate()}>
            {t("faqAdmin.deleteConfirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
