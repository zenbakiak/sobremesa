"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { Taxonomy, Term } from "@sobremesa/shared";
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
import { label, t } from "@/lib/i18n";
import { clearError } from "../errors";
import { TAXONOMIES_KEY, TERMS_KEY, USAGE_KEY, clearTerm } from "../queries";
import { NO_USE, type TermUse, movedText, usesText } from "../terms";

/** "Quitar de recetas y memorias" of a term that some have (issue #154): asks, saying how many lose it, then takes it
 *  off them. Removing sends no realtime events, so on success it fetches taxonomies, terms and uses again, then says
 *  what lost it. A refusal stays in the dialog with the server's reason. */
export function ClearTermDialog({ term, taxonomy, use }: { term: Term; taxonomy: Taxonomy; use: TermUse }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const name = label(term.name);

  const clear = useMutation({
    mutationFn: () => clearTerm(term.id),
    onSuccess: async (cleared) => {
      await Promise.all(
        [TAXONOMIES_KEY, TERMS_KEY, USAGE_KEY].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
      const what = movedText({ ...NO_USE, recipes: cleared.recipes, notes: cleared.notes });
      toast.success(
        what ? t("taxonomyAdmin.cleared", { name, what }) : t("taxonomyAdmin.clearedNothing", { name }),
      );
      setOpen(false);
    },
  });

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    clear.reset();
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" aria-label={t("taxonomyAdmin.clearOf", { name })}>
          {t("taxonomyAdmin.clear")}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("taxonomyAdmin.clearTitle", { name })}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("taxonomyAdmin.clearBody", {
              name,
              uses: usesText({ ...NO_USE, recipes: use.recipes, notes: use.notes }),
              taxonomy: label(taxonomy.name),
            })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {clear.isError && (
          <p role="alert" className="text-base font-medium text-destructive">
            {clearError(clear.error)}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel>{t("taxonomyAdmin.cancel")}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={clear.isPending}
            onClick={(e) => {
              // Stays open until the server answers: a refusal shows here.
              e.preventDefault();
              clear.mutate();
            }}
          >
            {clear.isPending ? t("taxonomyAdmin.clearing") : t("taxonomyAdmin.clearConfirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
