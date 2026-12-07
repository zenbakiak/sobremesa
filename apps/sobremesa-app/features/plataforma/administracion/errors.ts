import { ClientResponseError } from "pocketbase";

/** What the server said went wrong: a field's message (a 400 on `role` or `suspended`) or the response's own. */
export function errorMessage(e: unknown): string {
  if (e instanceof ClientResponseError) {
    const fields = Object.values((e.response?.data ?? {}) as Record<string, { message?: string }>);
    return fields.find((f) => f?.message)?.message ?? e.response?.message ?? e.message;
  }
  return e instanceof Error ? e.message : String(e);
}
