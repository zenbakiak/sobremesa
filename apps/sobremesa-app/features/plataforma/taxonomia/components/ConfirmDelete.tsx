"use client";

import { useId } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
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
import { taxonomyErrors } from "../errors";

/** Borrar of a taxonomy or a term, after asking. With `blocked` (it has terms, it is in use) the button stays
 *  disabled and the reason shows next to it; the server refuses anyway, and its reason shows in the error toast. */
export function ConfirmDelete({
  label,
  title,
  body,
  blocked,
  done,
  failed,
  onDelete,
}: {
  label: string;
  title: string;
  body: string;
  blocked?: string;
  done: string;
  failed: string;
  onDelete: () => Promise<unknown>;
}) {
  const reasonId = useId();
  const remove = useMutation({
    mutationFn: onDelete,
    onSuccess: () => toast.success(done),
    onError: (err) => toast.error(failed, { description: taxonomyErrors(err, []).form }),
  });

  return (
    <>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!!blocked || remove.isPending}
            aria-label={label}
            aria-describedby={blocked ? reasonId : undefined}
          >
            {t("taxonomyAdmin.delete")}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{title}</AlertDialogTitle>
            <AlertDialogDescription>{body}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("taxonomyAdmin.cancel")}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => remove.mutate()}>
              {t("taxonomyAdmin.deleteConfirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {blocked && (
        <p id={reasonId} className="basis-full text-sm text-muted-foreground">
          {blocked}
        </p>
      )}
    </>
  );
}
