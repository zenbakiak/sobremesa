"use client";

import { useMutation } from "@tanstack/react-query";
import { ClientResponseError } from "pocketbase";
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
import { requestAccountDeletion } from "../queries";
import { serverErrors } from "../server-errors";
import { FormMessage } from "./FormMessage";

const failure = (err: unknown) =>
  err instanceof ClientResponseError && err.status === 429
    ? t("deleteAccount.tooSoon")
    : serverErrors(err).form;

/** "Cancelar mi cuenta" of /cuenta/configuracion (PRD-20): after asking, the server mails a link to /cuenta/baja, where
 *  the cancellation is confirmed. Nothing changes until then. */
export function DeleteAccountRequest({ email }: { email: string }) {
  const request = useMutation({ mutationFn: requestAccountDeletion });
  return (
    <div className="flex flex-col items-start gap-6">
      <p className="max-w-2xl text-base">{t("deleteAccount.body")}</p>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button
            type="button"
            variant="destructive"
            size="lg"
            disabled={request.isPending}
            className="text-base"
          >
            {t("deleteAccount.open")}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteAccount.confirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("deleteAccount.confirmBody")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("deleteAccount.keep")}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => request.mutate()}>
              {t("deleteAccount.send")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <FormMessage
        error={request.isError ? failure(request.error) : undefined}
        success={request.isSuccess ? t("deleteAccount.sent", { email }) : undefined}
      />
    </div>
  );
}
