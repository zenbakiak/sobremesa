"use client";

import { useState } from "react";
import type { RecipeStatus } from "@sobremesa/shared";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { rowActions } from "../../actions";
import type { ContentKind } from "../../kinds";

/**
 * Why the editor is read-only (only drafts are edited, PRD-07 §3 and §6) and the move that makes it editable again,
 * the same as in Mis recetas and Mis memorias: withdraw from review, unpublish (after a confirmation: it leaves the site) or restore.
 */
export function StatusNotice({
  kind,
  record,
  onMove,
}: {
  kind: ContentKind;
  record: { id: string; slug: string; title: string; status: Exclude<RecipeStatus, "draft"> };
  onMove: (to: RecipeStatus) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const action = rowActions(kind, record).find((a) => a.kind === "status");
  const move = async (to: RecipeStatus) => {
    setBusy(true);
    try {
      await onMove(to);
    } catch (err) {
      toast.error(t("myRecipes.changeError", { title: record.title }), {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusy(false);
    }
  };

  const button = action?.kind === "status" && (
    <Button
      type="button"
      variant="secondary"
      disabled={busy}
      onClick={action.confirm ? undefined : () => move(action.to)}
      className="text-base"
    >
      {t(action.label)}
    </Button>
  );

  return (
    <Alert role="status" className="border-secondary bg-muted px-5 py-4 text-foreground">
      <AlertTitle className="line-clamp-none text-lg font-semibold">
        {t(`recipeForm.readOnly.${record.status}`)}
      </AlertTitle>
      <AlertDescription className="gap-3 text-base text-foreground">
        <p>{t(`recipeForm.readOnlyBody.${record.status}`)}</p>
        {action?.kind === "status" && action.confirm ? (
          <AlertDialog>
            <AlertDialogTrigger asChild>{button}</AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t("myRecipes.unpublishTitle", { title: record.title })}</AlertDialogTitle>
                <AlertDialogDescription>{t(`${kind.messages}.unpublishBody`)}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("myRecipes.cancel")}</AlertDialogCancel>
                <AlertDialogAction variant="destructive" onClick={() => move(action.to)}>
                  {t("myRecipes.unpublishConfirm")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : (
          button
        )}
      </AlertDescription>
    </Alert>
  );
}
