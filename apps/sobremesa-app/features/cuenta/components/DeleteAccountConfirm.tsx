"use client";

import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ClientResponseError } from "pocketbase";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { pb } from "@/lib/pb";
import posthog from "posthog-js";
import { deleteAccount } from "../queries";
import { serverErrors } from "../server-errors";
import { FormMessage } from "./FormMessage";

const failure = (err: unknown) =>
  err instanceof ClientResponseError && err.status === 400
    ? t("accountDelete.invalid")
    : serverErrors(err).form;

/** /cuenta/baja?token=…: what cancelling means and an explicit "Sí, cancelar mi cuenta". Once done, the session of
 *  this browser goes (the server already ended them all) with every cached query, and it says goodbye. */
export function DeleteAccountConfirm({ token }: { token: string }) {
  const queryClient = useQueryClient();
  const remove = useMutation({
    mutationFn: () => deleteAccount(token),
    onSuccess: () => {
      posthog.capture("account_deleted");
      pb().authStore.clear();
      queryClient.clear();
    },
  });

  if (remove.isSuccess)
    return (
      <div className="flex flex-col items-start gap-6">
        <FormMessage success={t("accountDelete.done")} />
        <Button asChild variant="secondary" size="lg" className="text-base">
          <Link href="/">{t("accountDelete.home")}</Link>
        </Button>
      </div>
    );
  if (!token) return <FormMessage error={t("accountDelete.invalid")} />;
  return (
    <div className="flex flex-col items-start gap-6">
      <p className="text-lg">{t("accountDelete.body")}</p>
      <FormMessage error={remove.isError ? failure(remove.error) : undefined} />
      <Button
        type="button"
        variant="destructive"
        size="lg"
        disabled={remove.isPending}
        onClick={() => remove.mutate()}
        className="text-base"
      >
        {remove.isPending ? t("accountDelete.working") : t("accountDelete.confirm")}
      </Button>
    </div>
  );
}
