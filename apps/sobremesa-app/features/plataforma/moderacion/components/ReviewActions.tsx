"use client";

import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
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
import posthog from "posthog-js";
import { QUEUE_BASE, type ReviewKind } from "../params";
import { approve, sendBack } from "../queries";
import { SendBackDialog } from "./SendBackDialog";

/** Aprobar and Devolver, each confirmed first. Either one ends with a toast and back in the queue; a refusal shows
 *  the server's message and stays. */
export function ReviewActions({ kind, id, title }: { kind: ReviewKind; id: string; title: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const decide = useMutation({
    mutationFn: (note: string | null) => (note === null ? approve(kind, id) : sendBack(kind, id, note)),
    onSuccess: async (_, note) => {
      posthog.capture("moderation_decision_completed", {
        content_kind: kind,
        decision: note === null ? "approved" : "sent_back",
      });
      toast.success(t(note === null ? "moderation.approved" : "moderation.sentBack", { title }));
      await queryClient.invalidateQueries({ queryKey: ["moderation"] });
      router.push(QUEUE_BASE[kind]);
    },
    onError: (err) => toast.error(t("moderation.error", { title }), { description: err.message }),
  });

  return (
    <div role="group" aria-label={t("moderation.actions")} className="flex flex-wrap gap-3">
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button type="button" size="lg" disabled={decide.isPending} className="text-base">
            {t("moderation.approve")}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("moderation.approveTitle", { title })}</AlertDialogTitle>
            <AlertDialogDescription>{t(`moderation.approveBody.${kind}`)}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("myRecipes.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={() => decide.mutate(null)}>
              {t("moderation.approveConfirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <SendBackDialog title={title} disabled={decide.isPending} onConfirm={(note) => decide.mutate(note)} />
    </div>
  );
}
