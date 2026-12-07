"use client";

import { useRef } from "react";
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
import { t } from "@/lib/i18n";

/** Asks before dropping what was typed in a drawer and not saved. Going on editing focuses `returnFocus()` (where the
 *  person was); discarding leaves the focus to whoever closes the drawer. */
export function DiscardDialog({
  open,
  onCancel,
  onDiscard,
  returnFocus,
}: {
  open: boolean;
  onCancel: () => void;
  onDiscard: () => void;
  returnFocus: () => HTMLElement | null;
}) {
  const discarded = useRef(false);
  return (
    <AlertDialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <AlertDialogContent
        onOpenAutoFocus={() => {
          discarded.current = false;
        }}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          if (!discarded.current) returnFocus()?.focus();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{t("admin.discardTitle")}</AlertDialogTitle>
          <AlertDialogDescription>{t("admin.discardBody")}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("admin.keepEditing")}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => {
              discarded.current = true;
              onDiscard();
            }}
          >
            {t("admin.discard")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
