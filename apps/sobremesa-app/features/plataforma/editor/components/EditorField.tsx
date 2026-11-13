import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";

export type A11y = { id: string; "aria-invalid": boolean; "aria-describedby"?: string };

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
  const describedBy =
    [hint && `${id}-hint`, count && `${id}-count`, error && `${id}-error`].filter(Boolean).join(" ") ||
    undefined;
  return (
    <Field>
      <FieldLabel htmlFor={id} className="text-lg">
        {label}
      </FieldLabel>
      {children({ id, "aria-invalid": !!error, "aria-describedby": describedBy })}
      {hint && (
        <FieldDescription id={`${id}-hint`} className="text-base">
          {hint}
        </FieldDescription>
      )}
      {count && (
        <FieldDescription id={`${id}-count`} className="text-right text-base tabular-nums">
          {count}
        </FieldDescription>
      )}
      {error && (
        <FieldError id={`${id}-error`} className="text-base">
          {error}
        </FieldError>
      )}
    </Field>
  );
}
