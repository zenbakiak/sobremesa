"use client";

import { useState } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { t } from "@/lib/i18n";

/** `review_note` holds up to 2000 characters (server/migrations). */
const NOTE_MAX = 2000;

/** "Devolver": asks for the note to the author, which can't be empty, and confirms. */
export function SendBackDialog({
  title,
  disabled,
  onConfirm,
}: {
  title: string;
  disabled: boolean;
  onConfirm: (note: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState(false);

  const confirm = () => {
    const text = note.trim();
    if (!text) return setError(true);
    setOpen(false);
    onConfirm(text);
  };

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="outline" size="lg" disabled={disabled} className="text-base">
          {t("moderation.sendBack")}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("moderation.sendBackTitle", { title })}</AlertDialogTitle>
          <AlertDialogDescription>{t("moderation.sendBackBody")}</AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex flex-col gap-2">
          <Label htmlFor="moderacion-nota">{t("moderation.note")}</Label>
          <Textarea
            id="moderacion-nota"
            value={note}
            maxLength={NOTE_MAX}
            rows={5}
            aria-invalid={error || undefined}
            aria-describedby={error ? "moderacion-nota-error" : undefined}
            onChange={(e) => {
              setNote(e.target.value);
              setError(false);
            }}
          />
          {error && (
            <p id="moderacion-nota-error" role="alert" className="text-sm text-destructive">
              {t("moderation.noteRequired")}
            </p>
          )}
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("myRecipes.cancel")}</AlertDialogCancel>
          <Button type="button" onClick={confirm}>
            {t("moderation.sendBackConfirm")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
