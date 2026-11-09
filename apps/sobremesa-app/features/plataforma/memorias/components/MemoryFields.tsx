"use client";

import { useFormContext } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { label, t } from "@/lib/i18n";
import { EditorField } from "../../editor/components/EditorField";
import { MarkdownField } from "../../editor/components/MarkdownField";
import { type FileOwner, PhotoField } from "../../editor/components/PhotoField";
import { TermChecks } from "../../editor/components/TermChecks";
import type { TermOptions } from "../../editor/values";
import { type MemoryValues, NOTE_KINDS, SUMMARY_MAX } from "../schemas";
import { RecipePicker } from "./RecipePicker";

const asIs = (text: string) => text;

/** The fields of a memory, in the order of the page: title, kind, recipe, summary, body, cover, links and terms. */
export function MemoryFields({
  options,
  authorId,
  owner,
  recipeTitle,
}: {
  options: TermOptions;
  authorId: string;
  owner: FileOwner;
  recipeTitle?: string;
}) {
  const form = useFormContext<MemoryValues>();
  const { errors } = form.formState;
  const select = "h-11 w-full bg-background text-lg";

  return (
    <>
      <EditorField id="memory-title" label={t("memoryForm.title")} error={errors.title?.message}>
        {(a11y) => (
          <Input {...a11y} {...form.register("title")} className="h-11 bg-background text-lg md:text-lg" />
        )}
      </EditorField>
      <EditorField id="memory-kind" label={t("memoryForm.kind")} error={errors.kind?.message}>
        {(a11y) => (
          <div className="w-72 max-w-full">
            <NativeSelect {...a11y} {...form.register("kind")} className={select}>
              {NOTE_KINDS.map((kind) => (
                <NativeSelectOption key={kind} value={kind}>
                  {t(`memoryForm.kind.${kind}`)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
        )}
      </EditorField>
      <RecipePicker authorId={authorId} initialTitle={recipeTitle} />
      <MarkdownField name="summary" label={t("memoryForm.summary")} max={SUMMARY_MAX} />
      <MarkdownField
        name="body"
        label={t("memoryForm.body")}
        hint={t("memoryForm.bodyHint")}
        preview={asIs}
      />
      <PhotoField name="cover" label={t("memoryForm.cover")} hint={t("memoryForm.coverHint")} owner={owner} />
      <EditorField
        id="memory-embeds"
        label={t("memoryForm.embeds")}
        hint={t("memoryForm.embedsHint")}
        error={errors.embeds?.message}
      >
        {(a11y) => (
          <Textarea
            {...a11y}
            {...form.register("embeds")}
            inputMode="url"
            className="min-h-24 bg-background text-lg md:text-lg"
          />
        )}
      </EditorField>
      <EditorField id="memory-region" label={t("memoryForm.region")}>
        {(a11y) => (
          <div className="w-72 max-w-full">
            <NativeSelect {...a11y} {...form.register("region")} className={select}>
              <NativeSelectOption value="">{t("memoryForm.regionPlaceholder")}</NativeSelectOption>
              {options.states.map((s) => (
                <NativeSelectOption key={s.id} value={s.id}>
                  {label(s.name)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
        )}
      </EditorField>
      <TermChecks name="occasions" legend={t("memoryForm.occasions")} terms={options.occasions} />
    </>
  );
}
