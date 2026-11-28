// Minimal i18n: one JSON file per locale, Spanish is the source of truth (same scheme as apps/web).
import es from "../messages/es.json";
import type { I18nText } from "@sobremesa/shared";

const messages: Record<string, string> = es;
export const locale = "es";

/** UI text for `key`, with `{name}` placeholders filled from `vars`. A missing key renders as the key itself. */
export function t(key: string, vars: Record<string, string | number> = {}) {
  return (messages[key] ?? key).replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
}

/** The text of `key` before and after its `{slot}`, to put an element (a link) there; the other placeholders are
 *  filled from `vars`. Without that placeholder everything is "before". */
export function tAround(
  key: string,
  slot: string,
  vars: Record<string, string | number> = {},
): [string, string] {
  const mark = "\u0000";
  const [before, after = ""] = t(key, { ...vars, [slot]: mark }).split(mark);
  return [before, after];
}

/** Picks the current locale from a stored i18n field ({es, en, …}). */
export function label(text: I18nText | null | undefined) {
  return text?.[locale] ?? text?.es ?? "";
}

const plural = new Intl.PluralRules(locale);

/** The key of the form that agrees with `n`: `key.one` or `key.other`. */
export const pluralKey = (key: string, n: number) => `${key}.${plural.select(n) === "one" ? "one" : "other"}`;

/** Text that agrees with `n`: `key.one` or `key.other` ("1 elegido", "3 elegidos"), with `{n}` filled in. */
export function tn(key: string, n: number, vars: Record<string, string | number> = {}) {
  return t(pluralKey(key, n), { ...vars, n });
}
