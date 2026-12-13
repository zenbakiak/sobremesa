// Deterministic recipe parsing (no LLM): units, quantities, times and sections.
// The importer only calls an LLM when `parseRecipeText` is not confident.

import type { IngredientLine } from "./types.ts";

/** Canonical unit keys and the Spanish/English spellings that map to them. */
export const UNITS: Record<string, string[]> = {
  g: ["g", "gr", "grs", "gramo", "gramos"],
  kg: ["kg", "kilo", "kilos", "kilogramo", "kilogramos"],
  ml: ["ml", "mililitro", "mililitros"],
  l: ["l", "lt", "lts", "litro", "litros"],
  taza: ["taza", "tazas", "tz", "cup", "cups"],
  cda: ["cda", "cdas", "cucharada", "cucharadas", "tbsp"],
  cdita: ["cdita", "cditas", "cucharadita", "cucharaditas", "tsp"],
  lb: ["lb", "lbs", "libra", "libras"],
  oz: ["oz", "onza", "onzas"],
  pieza: ["pieza", "piezas", "pza", "pzas", "pz"],
  diente: ["diente", "dientes"],
  pizca: ["pizca", "pizcas"],
  rama: ["rama", "ramas", "ramita", "ramitas"],
  hoja: ["hoja", "hojas"],
  lata: ["lata", "latas"],
  manojo: ["manojo", "manojos"],
  rebanada: ["rebanada", "rebanadas"],
  paquete: ["paquete", "paquetes"],
};

const UNIT_INDEX = new Map(Object.entries(UNITS).flatMap(([k, vs]) => vs.map((v) => [v, k] as const)));

const WORD_NUMBERS: Record<string, number> = {
  un: 1, una: 1, uno: 1, medio: 0.5, media: 0.5, dos: 2, tres: 3, cuatro: 4, cinco: 5,
  seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, docena: 12,
};

const FRACTIONS: Record<string, number> = { "½": 0.5, "⅓": 1 / 3, "⅔": 2 / 3, "¼": 0.25, "¾": 0.75, "⅛": 0.125 };

export function normalizeUnit(u: string): string | undefined {
  return UNIT_INDEX.get(u.toLowerCase().replace(/\.$/, ""));
}

/** Parses "1", "1.5", "1,5", "1/2", "½", "1 1/2", "1½", "una", "2-3" (keeps 2). */
export function parseQuantity(s: string): { value: number; rest: string } | undefined {
  let m: RegExpMatchArray | null;
  let value: number | undefined;
  if ((m = s.match(/^\s*(\d+)\s+(\d+)\/(\d+)/))) value = +m[1] + +m[2] / +m[3];
  else if ((m = s.match(/^\s*(\d+)\/(\d+)/))) value = +m[1] / +m[2];
  else if ((m = s.match(/^\s*(\d+)?\s*([½⅓⅔¼¾⅛])/))) value = (m[1] ? +m[1] : 0) + FRACTIONS[m[2]];
  else if ((m = s.match(/^\s*(\d+(?:[.,]\d+)?)/))) value = Number(m[1].replace(",", "."));
  else if ((m = s.match(/^\s*(\p{L}+)(?=\s)/u)) && WORD_NUMBERS[m[1].toLowerCase()] !== undefined) value = WORD_NUMBERS[m[1].toLowerCase()];
  if (value === undefined || !m) return;
  const rest = s.slice(m[0].length).replace(/^\s*(?:-|a)\s*\d+(?:[.,]\d+)?/, "").trimStart();
  return { value: Math.round(value * 1000) / 1000, rest };
}

/** "2 tazas de harina, cernida" -> { quantity: 2, unit: "taza", text, name: "harina", note: "cernida" } */
export function parseIngredientLine(raw: string): IngredientLine & { name: string } {
  const text = raw.replace(/^\s*[-*•·]\s*/, "").trim();
  let rest = text;
  const line: IngredientLine & { name: string } = { text, name: "" };

  const q = parseQuantity(rest);
  if (q) {
    line.quantity = q.value;
    rest = q.rest;
    const u = rest.match(/^(?:de\s+)?(\p{L}+\.?)\s*/u); // "3/4 de taza de …"
    const unit = u && normalizeUnit(u[1]);
    if (unit) {
      line.unit = unit;
      rest = rest.slice(u[0].length);
    }
  }
  rest = rest.replace(/^(de|del)\s+/i, "");
  const gusto = rest.match(/\s*(al gusto|c\/n|cantidad necesaria)\s*$/i);
  if (gusto) {
    line.note = gusto[1].toLowerCase();
    rest = rest.slice(0, gusto.index);
  }
  const [name, ...note] = rest.split(/,|\(/);
  if (note.length) line.note = [line.note, note.join(",").replace(/\)\s*$/, "").trim()].filter(Boolean).join("; ");
  line.name = name.trim();
  return line;
}

/** "1 hora 30 minutos" -> 90, "45 min" -> 45, "1½ h" -> 90, "una hora y media" -> 90, "2 horas y cuarto" -> 135. */
export function parseMinutes(s: string): number | undefined {
  let total = 0;
  let found = false;
  for (const m of s.toLowerCase().matchAll(/(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?\s*[½¼¾]?|[½¼¾]|una|media)\s*(?:(h|hr|hrs|hora|horas)\b(?:\s+y\s+(media|cuarto)\b)?|(?:min|mins|minuto|minutos)\b)/g)) {
    const n = m[1].trim() === "una" ? 1 : m[1].trim() === "media" ? 0.5 : (parseQuantity(m[1])?.value ?? 0);
    total += m[2] ? (n + (m[3] === "media" ? 0.5 : m[3] === "cuarto" ? 0.25 : 0)) * 60 : n;
    found = true;
  }
  return found ? Math.round(total) : undefined;
}

export function fold(s: string): string {
  return s.normalize("NFD").replace(/\p{Mn}/gu, "").toLowerCase().trim();
}

/**
 * Finds the canonical ingredient named in `text` by key, name or alias: accent-insensitive, every word may be
 * plural, longest name wins ("nuez de castilla" over "nuez"). Same rules as server/nutrition/nutrition.go Matcher.
 */
export function matchIngredient<T extends { id: string; key: string; name: { es: string }; aliases: string[] | null }>(
  text: string,
  catalog: T[],
): T | undefined {
  const t = fold(text);
  let best: { item: T; n: number } | undefined;
  for (const item of catalog) {
    for (const raw of [item.key, item.name.es, ...(item.aliases ?? [])]) {
      for (const part of raw.split("/")) {
        const f = fold(part.replace(/_/g, " "));
        if (f.length < 3 || (best && f.length <= best.n)) continue;
        const words = f.split(/\s+/).map((w) => {
          const q = w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          return w.endsWith("z") ? `${q.slice(0, -1)}(z|ces)` : `${q}(e?s)?`; // nuez/nueces, ajo/ajos
        });
        if (new RegExp(`\\b${words.join("\\s+")}\\b`).test(t)) best = { item, n: f.length };
      }
    }
  }
  return best?.item;
}

export interface ParsedRecipe {
  title: string;
  summary: string;
  ingredient_lines: (IngredientLine & { name: string })[];
  instructions: string;
  prep_minutes?: number;
  cook_minutes?: number;
  servings?: number;
  /** True when title, ingredients and steps were found and most lines parsed cleanly. */
  confident: boolean;
}

const HEADINGS = {
  ingredients: /^(ingredientes|ingredients)\b/i,
  steps: /^(preparaci[oó]n|procedimiento|instrucciones|modo de preparaci[oó]n|elaboraci[oó]n|pasos|instructions|method)\b/i,
};

const STEP_NUM = /^\d+[.)](?!\d)/; // "1." or "2)", not "1.5 kg"
const STEP_MARK = /^(\d+[.)](?!\d)|[-*•])\s*/;

/** Splits plain text or markdown into a recipe using common Spanish cookbook headings. */
export function parseRecipeText(input: string): ParsedRecipe {
  const lines = input.replace(/\r\n?/g, "\n").split("\n").map((l) => l.trim());
  // PDF page footer: the title followed by the page number, glued to the text ("…, laPan de Plátano1 …")
  // or alone on its line ("Pan de Plátano 2"). Not after a space: "Acomoda Galletas 4" is real text.
  const first = (lines.find(Boolean) ?? "").replace(/^#+\s*/, "").replace(/\*\*/g, "").trim();
  const t = first.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const footer = first && new RegExp(`(?<=\\S)${t}\\s*\\d{1,3}(?!\\d)\\s*|^${t}\\s*\\d{1,3}$`, "g");
  let section: "head" | "ingredients" | "steps" = "head";
  const head: string[] = [];
  const ing: string[] = [];
  const steps: string[] = [];
  let prep: number | undefined, cook: number | undefined, servings: number | undefined;

  for (const line of lines) {
    const raw = footer ? line.replace(footer, " ").trim() : line;
    const l = raw.replace(/^#+\s*/, "").replace(/\*\*/g, "").replace(/:$/, "").trim();
    if (!l) {
      if (!line && section === "steps") steps.push(""); // a blank line ends an unnumbered step
      continue;
    }
    if (HEADINGS.ingredients.test(l)) { section = "ingredients"; continue; }
    if (HEADINGS.steps.test(l)) { section = "steps"; continue; }
    const kv = l.match(/^(tiempo de preparaci[oó]n|preparaci[oó]n|tiempo de cocci[oó]n|cocci[oó]n|porciones|rinde|raciones)\s*:\s*(.+)$/i);
    if (kv) {
      const k = fold(kv[1]);
      if (/^(porcion|rinde|racion)/.test(k)) servings = parseQuantity(kv[2])?.value;
      else if (k.includes("coccion")) cook = parseMinutes(kv[2]);
      else prep = parseMinutes(kv[2]);
      continue;
    }
    (section === "head" ? head : section === "ingredients" ? ing : steps).push(raw);
  }

  // Two-column pages saved as PDF can emit both headings back to back, so the ingredients land among the
  // steps. Take the first run of 2+ lines with a quantity as the ingredients; what precedes it is intro text.
  if (!ing.length) {
    const body = steps.filter(Boolean);
    const isIng = (l = "") => !STEP_NUM.test(l) && parseIngredientLine(l).quantity !== undefined;
    const start = body.findIndex((l, i) => isIng(l) && isIng(body[i + 1]));
    if (start >= 0) {
      let end = start;
      while (isIng(body[end])) end++;
      head.push(...body.slice(0, start));
      ing.push(...body.slice(start, end));
      steps.splice(0, steps.length, ...body.slice(end));
    }
  }

  const title = (head[0] ?? "").replace(/^#+\s*/, "").trim();
  const ingredient_lines = ing.map(parseIngredientLine).filter((l) => l.name);
  const clean = ingredient_lines.filter((l) => l.quantity !== undefined || l.note).length;
  // PDFs wrap long lines. In numbered steps an unmarked line continues the previous step; in unnumbered ones
  // a step ends at a line ending in . ! ? : or at a blank line.
  const numbered = steps.some((s) => STEP_NUM.test(s));
  const stepList: string[] = [];
  let open = false;
  for (const s of steps) {
    if (!s) { open = false; continue; }
    if (stepList.length && (numbered || open) && !STEP_MARK.test(s)) stepList[stepList.length - 1] += " " + s;
    else stepList.push(s.replace(STEP_MARK, ""));
    open = !/[.!?:]$/.test(s);
  }
  return {
    title,
    summary: head.slice(1).join(" ").replace(/^#+\s*/, "").slice(0, 600),
    ingredient_lines,
    instructions: stepList.map((s, i) => `${i + 1}. ${s}`).join("\n"),
    prep_minutes: prep,
    cook_minutes: cook,
    servings,
    confident: !!title && ingredient_lines.length > 0 && stepList.length > 0 && clean / ingredient_lines.length >= 0.7,
  };
}
