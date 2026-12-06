"use client";

import { useContext, useRef, useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { EyeIcon, HeadingIcon, PencilIcon } from "lucide-react";
import { Markdown } from "@/components/Markdown";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { EditorField, FieldLookContext, QUESTION_CONTROL } from "./EditorField";

/** The text fields of the recipe stepper, the memory form (`body`) and the FAQ form (`answer`). */
type TextField =
  "ingredients_text" | "instructions" | "summary" | "sharer_story" | "memory" | "body" | "answer";

/** `text` with a Markdown title ("#### ") at the start of the line where the cursor is (once). */
export function withHeading(text: string, cursor: number) {
  const start = text.lastIndexOf("\n", cursor - 1) + 1;
  if (text.startsWith("#### ", start)) return { text, cursor };
  return { text: `${text.slice(0, start)}#### ${text.slice(start)}`, cursor: cursor + 5 };
}

/**
 * A textarea of the stepper or the memory form. With `preview`, it has a "Título" button (`####`, the only formatting PRD-07 asks
 * for) and a "Vista previa" toggle that swaps the textarea (hidden, not unmounted, so it keeps its value and its
 * registration) for how the text will read (with `gfm`, as the legal pages render it); with `min`/`max`, a character
 * count (worded by `countText` when given).
 */
export function MarkdownField({
  name,
  label,
  hint,
  preview,
  min,
  max,
  countText,
  placeholder,
  gfm,
}: {
  name: TextField;
  label: string;
  hint?: string;
  preview?: (text: string) => string;
  min?: number;
  max?: number;
  countText?: (n: number) => string;
  placeholder?: string;
  gfm?: boolean;
}) {
  const form = useFormContext<Record<TextField, string>>();
  const value = useWatch({ control: form.control, name }) ?? "";
  const error = form.formState.errors[name]?.message;
  const [showPreview, setShowPreview] = useState(false);
  const area = useRef<HTMLTextAreaElement | null>(null);
  const { ref, ...field } = form.register(name);
  const id = `recipe-${name}`;
  const question = useContext(FieldLookContext) === "pregunta";
  const pill = question ? "font-cuenta" : undefined;

  const addHeading = () => {
    const el = area.current;
    const next = withHeading(value, el?.selectionStart ?? value.length);
    form.setValue(name, next.text, { shouldDirty: true, shouldValidate: true });
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(next.cursor, next.cursor);
    });
  };

  const togglePreview = () => {
    setShowPreview(!showPreview);
    // Back to writing: the textarea shows again with the cursor in it.
    if (showPreview) requestAnimationFrame(() => area.current?.focus());
  };

  const length = [...value.trim()].length;
  const count =
    max === undefined
      ? undefined
      : countText
        ? countText(length)
        : min === undefined
          ? t("recipeForm.count", { n: length, max })
          : t("recipeForm.countRange", { n: length, min, max });

  return (
    <EditorField id={id} label={label} hint={hint} count={count} error={error}>
      {(a11y) => (
        <div className="flex flex-col gap-2">
          {preview && (
            <div className="flex flex-wrap gap-2">
              {!showPreview && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={addHeading}
                  aria-controls={id}
                  className={pill}
                >
                  <HeadingIcon aria-hidden />
                  {t("recipeForm.heading")}
                </Button>
              )}
              <Button type="button" variant="outline" onClick={togglePreview} className={pill}>
                {showPreview ? <PencilIcon aria-hidden /> : <EyeIcon aria-hidden />}
                {t(showPreview ? "recipeForm.keepWriting" : "recipeForm.preview")}
              </Button>
            </div>
          )}
          <Textarea
            {...field}
            {...a11y}
            placeholder={placeholder}
            hidden={preview && showPreview}
            ref={(el) => {
              ref(el);
              area.current = el;
            }}
            className={cn("min-h-40 bg-background text-lg md:text-lg", question && QUESTION_CONTROL)}
          />
          {preview && showPreview && (
            <section
              aria-label={t("recipeForm.previewOf", { label })}
              className={cn("rounded-md border bg-papel px-4 py-3", question && "rounded-xl")}
            >
              {value.trim() ? (
                <Markdown gfm={gfm}>{preview(value)}</Markdown>
              ) : (
                <p className="text-lg text-muted-foreground italic">{t("recipeForm.previewEmpty")}</p>
              )}
            </section>
          )}
        </div>
      )}
    </EditorField>
  );
}
