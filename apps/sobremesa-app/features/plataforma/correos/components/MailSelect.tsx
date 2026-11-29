import { Field, FieldLabel } from "@/components/ui/field";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { t } from "@/lib/i18n";

/** A labelled select of `options`, each named by the message `<prefix>.<option>`. */
export function MailSelect<T extends string>({
  id,
  label,
  prefix,
  options,
  value,
  onChange,
}: {
  id: string;
  label: string;
  prefix: string;
  options: T[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <Field className="w-auto">
      <FieldLabel htmlFor={id} className="text-base">
        {label}
      </FieldLabel>
      <NativeSelect
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="h-11 min-w-56 text-base"
      >
        {options.map((o) => (
          <NativeSelectOption key={o} value={o}>
            {t(`${prefix}.${o}`)}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </Field>
  );
}
