import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type Common = { id: string; label: string; hint?: string; error?: string };

/** Label, input (or textarea with `multiline`), hint and error of one form field, wired for screen readers:
 *  the input names its hint and error with aria-describedby and is aria-invalid while the error shows. */
export function TextField({
  id,
  label,
  hint,
  error,
  multiline,
  ...input
}: Common &
  (
    | ({ multiline?: false } & React.ComponentProps<"input">)
    | ({ multiline: true } & React.ComponentProps<"textarea">)
  )) {
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  const a11y = { id, "aria-invalid": !!error, "aria-describedby": describedBy };
  return (
    <Field>
      <FieldLabel htmlFor={id} className="text-base">
        {label}
      </FieldLabel>
      {multiline ? (
        <Textarea {...(input as React.ComponentProps<"textarea">)} {...a11y} className="min-h-32 text-base" />
      ) : (
        <Input {...(input as React.ComponentProps<"input">)} {...a11y} className="h-11 text-base" />
      )}
      {hint && <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription>}
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </Field>
  );
}
