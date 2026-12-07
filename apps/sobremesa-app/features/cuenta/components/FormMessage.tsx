import type { ReactNode } from "react";

/** A message about the whole form: an error (announced at once) or a confirmation (announced politely). */
export function FormMessage({ error, success }: { error?: ReactNode; success?: string }) {
  if (error)
    return (
      <p role="alert" className="text-base font-medium">
        {error}
      </p>
    );
  if (success)
    return (
      <p role="status" className="text-base">
        {success}
      </p>
    );
  return null;
}
