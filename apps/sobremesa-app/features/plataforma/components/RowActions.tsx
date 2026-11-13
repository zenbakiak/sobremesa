"use client";

import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { RecipeStatus } from "@sobremesa/shared";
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
import { rowActions } from "../actions";
import type { ContentKind } from "../kinds";
import { type MyItem, setStatus } from "../queries";

/** The buttons of a row (actions.ts): links, and status moves that refresh the list and confirm with a toast.
 *  A refused move shows the server's message. Unpublishing asks first, since the record leaves the site. */
export function RowActions({ kind, item, title }: { kind: ContentKind; item: MyItem; title: string }) {
  const queryClient = useQueryClient();
  const move = useMutation({
    mutationFn: (to: RecipeStatus) => setStatus(kind, item.id, to),
    onSuccess: (_, to) => {
      toast.success(t("myRecipes.changed", { title, status: t(`recipeStatus.${to}`) }));
      return queryClient.invalidateQueries({ queryKey: [kind.collection, "mine"] });
    },
    onError: (err) => toast.error(t("myRecipes.changeError", { title }), { description: err.message }),
  });

  return (
    <div role="group" aria-label={t("myRecipes.actions", { title })} className="flex flex-wrap gap-2">
      {rowActions(kind, item).map((action) => {
        const label = t(action.label);
        if (action.kind === "link")
          return (
            <Button key={label} asChild variant="outline">
              <Link href={action.href}>{label}</Link>
            </Button>
          );
        const button = (
          <Button
            key={label}
            type="button"
            variant="outline"
            disabled={move.isPending}
            onClick={action.confirm ? undefined : () => move.mutate(action.to)}
          >
            {label}
          </Button>
        );
        if (!action.confirm) return button;
        return (
          <AlertDialog key={label}>
            <AlertDialogTrigger asChild>{button}</AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t("myRecipes.unpublishTitle", { title })}</AlertDialogTitle>
                <AlertDialogDescription>{t(`${kind.messages}.unpublishBody`)}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("myRecipes.cancel")}</AlertDialogCancel>
                <AlertDialogAction variant="destructive" onClick={() => move.mutate(action.to)}>
                  {t("myRecipes.unpublishConfirm")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        );
      })}
    </div>
  );
}
