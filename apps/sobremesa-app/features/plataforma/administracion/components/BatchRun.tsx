"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { t, tn } from "@/lib/i18n";
import { errorMessage } from "../errors";
import { ADMIN_KEY, type BatchResult } from "../queries";

/** "Aplicar" of a batch bar: asks for confirmation, runs the batch in one call and then shows how many changed and
 *  which failed and why (the parent's BatchSummary, from `onDone`); the tables are refetched. */
export function BatchRun({
  count,
  action,
  value,
  disabled,
  run,
  onDone,
}: {
  count: number;
  action: string;
  value: string;
  disabled: boolean;
  run: () => Promise<BatchResult>;
  onDone: (result: BatchResult) => void;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const mutation = useMutation({
    mutationFn: run,
    onSettled: () => {
      setOpen(false);
      return queryClient.invalidateQueries({ queryKey: ADMIN_KEY });
    },
    onSuccess: onDone,
  });
  return (
    <>
      <Button type="button" disabled={disabled} onClick={() => setOpen(true)}>
        {t("admin.batch.apply")}
      </Button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tn("admin.batch.confirmTitle", count)}</AlertDialogTitle>
            <AlertDialogDescription>{t("admin.batch.confirmBody", { action, value })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("admin.batch.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              disabled={mutation.isPending}
              onClick={(e) => {
                e.preventDefault();
                mutation.mutate();
              }}
            >
              {t(mutation.isPending ? "admin.batch.working" : "admin.batch.confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {mutation.isError && (
        <p role="alert" className="basis-full text-destructive">
          {t("admin.batch.error", { error: errorMessage(mutation.error) })}
        </p>
      )}
    </>
  );
}
