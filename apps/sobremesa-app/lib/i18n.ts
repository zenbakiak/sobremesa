// Minimal i18n: one JSON file per locale, Spanish is the source of truth (same scheme as apps/web).
import es from "../messages/es.json";
import type { I18nText } from "@sobremesa/shared";

const messages: Record<string, string> = es;
export const locale = "es";

/** UI text for `key`, with `{name}` placeholders filled from `vars`. A missing key renders as the key itself. */
export function t(key: string, vars: Record<string, string | number> = {}) {
  return (messages[key] ?? key).replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
}

/** Picks the current locale from a stored i18n field ({es, en, …}). */
export function label(text: I18nText | null | undefined) {
  return text?.[locale] ?? text?.es ?? "";
}
