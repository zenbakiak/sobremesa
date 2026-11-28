"use client";

import { createContext, useContext } from "react";
import { cva } from "class-variance-authority";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";

export type A11y = { id: string; "aria-invalid": boolean; "aria-describedby"?: string };

/** How the fields read: "cuenta" (the memory form) or "pregunta", the recipe form v2 (PRD-15), where each label is a
 *  question in serif and hints, errors and counts are small text under the control. Set by the form around them. */
export type FieldLook = "cuenta" | "pregunta";
export const FieldLookContext = createContext<FieldLook>("cuenta");

/** A text control in the "pregunta" look: a wide box with a rounded fine edge, on the page's own background. */
export const QUESTION_CONTROL = "rounded-xl bg-transparent px-4 py-3 font-cuenta text-lg md:text-lg";

const labelLook = cva("", {
  variants: {
    look: {
      cuenta: "text-lg",
      pregunta: "mb-2 font-serif text-2xl leading-tight font-normal text-cafe md:text-3xl",
    },
  },
});
const noteLook = cva("", { variants: { look: { cuenta: "text-base", pregunta: "text-sm" } } });

/** Label, control, hint, character count and error of one field of the stepper, wired for screen readers: the
 *  control gets its id, aria-invalid and the ids of its hint and error from `children(a11y)`. */
export function EditorField({
  id,
  label,
  hint,
  count,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  count?: string;
  error?: string;
  children: (a11y: A11y) => React.ReactNode;
}) {
  const look = useContext(FieldLookContext);
  const describedBy =
    [hint && `${id}-hint`, count && `${id}-count`, error && `${id}-error`].filter(Boolean).join(" ") ||
    undefined;
  return (
    <Field>
      <FieldLabel htmlFor={id} className={labelLook({ look })}>
        {label}
      </FieldLabel>
      {children({ id, "aria-invalid": !!error, "aria-describedby": describedBy })}
      {hint && (
        <FieldDescription id={`${id}-hint`} className={noteLook({ look })}>
          {hint}
        </FieldDescription>
      )}
      {count && (
        <FieldDescription
          id={`${id}-count`}
          className={noteLook({ look, className: look === "cuenta" && "text-right tabular-nums" })}
        >
          {count}
        </FieldDescription>
      )}
      {error && (
        <FieldError id={`${id}-error`} className={noteLook({ look })}>
          {error}
        </FieldError>
      )}
    </Field>
  );
}
