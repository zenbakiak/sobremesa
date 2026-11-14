"use client";

import Link from "next/link";
import { useFormContext } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { EditorField } from "../../editor/components/EditorField";
import { albumHref } from "../links";
import type { PasteKind, PasteValues } from "../schema";
import { ImageFields } from "./ImageFields";
import { AudioFields, VideoFields } from "./MediaFields";
import { inputClass, TextFields } from "./TextFields";

/** The card of the form: its title, the fields of `kind`, the signature and the foot with "Cancelar" and "Pegar en el
 *  álbum". While it is being sent (`step` says how it goes) everything is locked. */
export function PasteFields({ kind, slug, step }: { kind: PasteKind; slug: string; step?: string }) {
  const form = useFormContext<PasteValues>();
  const { errors } = form.formState;

  return (
    <fieldset disabled={!!step} className="flex min-w-0 flex-col gap-6">
      <h2
        id="pegar-form-title"
        className="font-receta text-3xl font-semibold text-cafe italic md:text-titulo-paso"
      >
        {t(`pegarRecuerdo.heading.${kind}`)}
      </h2>
      {(kind === "photo_set" || kind === "illustration_set") && <ImageFields kind={kind} />}
      {kind === "video" && <VideoFields />}
      {kind === "audio" && <AudioFields />}
      <TextFields kind={kind} />
      <EditorField
        id="pegar-signature"
        label={t("pegarRecuerdo.signature")}
        hint={t("pegarRecuerdo.signatureHint")}
        error={errors.signature?.message}
      >
        {(a11y) => (
          <Input
            {...a11y}
            {...form.register("signature")}
            placeholder={t("pegarRecuerdo.signaturePlaceholder")}
            className={cn(inputClass, "sm:max-w-90")}
          />
        )}
      </EditorField>
      <div className="flex flex-wrap items-center justify-end gap-3 border-t pt-4">
        <p className="flex-[1_1_15rem] text-sm text-muted-foreground italic">{t("pegarRecuerdo.reviewed")}</p>
        <Button asChild variant="ghost" className="h-11 px-4 text-base">
          <Link href={albumHref(slug)}>{t("pegarRecuerdo.cancel")}</Link>
        </Button>
        <Button type="submit" variant="secondary" className="h-12 px-6 text-base">
          {t("pegarRecuerdo.submit")}
        </Button>
      </div>
      <p role="status" className="min-h-6 text-right text-base text-muted-foreground">
        {step}
      </p>
    </fieldset>
  );
}
