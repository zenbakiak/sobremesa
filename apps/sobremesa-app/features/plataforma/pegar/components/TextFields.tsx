"use client";

import { useFormContext } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { t } from "@/lib/i18n";
import { EditorField } from "../../editor/components/EditorField";
import { MarkdownField } from "../../editor/components/MarkdownField";
import { BODY_MAX, KIND_FIELDS, type PasteKind, type PasteValues } from "../schema";

const asIs = (text: string) => text;
/** "10 000": groups of three digits with a no-break space, as the PRD writes the limit. */
const grouped = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
const countText = (n: number) => t("pegarRecuerdo.count", { n: grouped(n), max: grouped(BODY_MAX) });

export const inputClass = "h-11 bg-background text-lg md:text-lg";

/** The text fields of `kind`, as many as it has: title, the body in Markdown (with its preview and count) and who a
 *  poem or a quote comes from. The labels change with the kind; the values are the same fields for every kind. */
export function TextFields({ kind }: { kind: PasteKind }) {
  const form = useFormContext<PasteValues>();
  const { errors } = form.formState;
  const used = KIND_FIELDS[kind];

  return (
    <>
      {used.includes("title") && (
        <EditorField id="pegar-title" label={t("pegarRecuerdo.titleField")} error={errors.title?.message}>
          {(a11y) => (
            <Input
              {...a11y}
              {...form.register("title")}
              placeholder={t(
                kind === "audio" ? "pegarRecuerdo.titlePlaceholderAudio" : "pegarRecuerdo.titlePlaceholder",
              )}
              className={inputClass}
            />
          )}
        </EditorField>
      )}
      {used.includes("body") && (
        <MarkdownField
          name="body"
          label={t(`pegarRecuerdo.body.${kind}`)}
          preview={asIs}
          max={BODY_MAX}
          countText={countText}
          placeholder={kind === "audio" ? undefined : t(`pegarRecuerdo.bodyPlaceholder.${kind}`)}
        />
      )}
      {used.includes("attribution") && (
        <EditorField
          id="pegar-attribution"
          label={t(`pegarRecuerdo.attribution.${kind}`)}
          error={errors.attribution?.message}
        >
          {(a11y) => <Input {...a11y} {...form.register("attribution")} className={inputClass} />}
        </EditorField>
      )}
    </>
  );
}
