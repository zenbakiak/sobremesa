// What a recipe or a memory says aloud (PRD-08, PRD-09): visible text -> sentences, the Markdown tree as the page
// renders it (raw HTML dropped), the steps as numbered on the page, the notices when a step's time is up, and the
// sections each ▶ reads with a hash of their audio. One implementation for the web (the ▶ and their MP3) and the
// worker (which pre-generates the MP3), so what is heard is what is shown. Pure and deterministic; the phrases are
// constants here because the worker has no `t()`. Tested in speech.test.ts.

import { fromMarkdown } from "mdast-util-from-markdown";
import { normalizeUnit, parseMinutes, parseQuantity } from "./parse.ts";
import type { IngredientLine, Note, Recipe } from "./types.ts";

// ---- Text -> sentences ----

type Gender = "m" | "f";
type Word = { one: string; many: string; gender: Gender };

/** How each canonical unit of `normalizeUnit` (plus time) is said. Units missing here are left as written. */
const SPOKEN: Record<string, Word> = {
  g: { one: "gramo", many: "gramos", gender: "m" },
  kg: { one: "kilo", many: "kilos", gender: "m" },
  ml: { one: "mililitro", many: "mililitros", gender: "m" },
  l: { one: "litro", many: "litros", gender: "m" },
  taza: { one: "taza", many: "tazas", gender: "f" },
  cda: { one: "cucharada", many: "cucharadas", gender: "f" },
  cdita: { one: "cucharadita", many: "cucharaditas", gender: "f" },
  lb: { one: "libra", many: "libras", gender: "f" },
  oz: { one: "onza", many: "onzas", gender: "f" },
  pieza: { one: "pieza", many: "piezas", gender: "f" },
  min: { one: "minuto", many: "minutos", gender: "m" },
  h: { one: "hora", many: "horas", gender: "f" },
};

/** Spellings `normalizeUnit` doesn't know (it covers ingredient units, not time). */
const EXTRA_UNITS: Record<string, string> = {
  tza: "taza",
  tzas: "taza",
  cdta: "cdita",
  cdtas: "cdita",
  min: "min",
  mins: "min",
  minuto: "min",
  minutos: "min",
  h: "h",
  hr: "h",
  hrs: "h",
  hora: "h",
  horas: "h",
};

function unitWord(raw: string): Word | undefined {
  const key = normalizeUnit(raw) ?? EXTRA_UNITS[raw.toLowerCase()];
  return key ? SPOKEN[key] : undefined;
}

const FRACTION: Record<string, number> = {
  "½": 0.5,
  "¼": 0.25,
  "¾": 0.75,
  "1/2": 0.5,
  "1/4": 0.25,
  "3/4": 0.75,
};

/** "½" + taza -> "media taza"; 1 + "½" + kilo -> "un kilo y medio". */
function sayFraction(whole: number, part: number, w: Word): string {
  const half = w.gender === "f" ? "media" : "medio";
  const one = w.gender === "f" ? "una" : "un";
  const tail = part === 0.5 ? half : part === 0.25 ? "un cuarto" : "tres cuartos";
  if (!whole) return part === 0.5 ? `${half} ${w.one}` : `${tail} de ${w.one}`;
  return `${whole === 1 ? one : whole} ${whole === 1 ? w.one : w.many} y ${tail}`;
}

// A quantity (mixed "1 1/2" / "1½", fraction, or number) right before a unit word, optionally joined by "de".
// The unit's abbreviation period is eaten only when the sentence goes on ("2 cdas. de azúcar").
const QUANTITY_UNIT =
  /(?<![\p{L}\d.,/])(?:(\d+)\s+([13]\/[24])|(\d+)\s*([½¼¾])|([13]\/[24]|[½¼¾])|(\d+(?:[.,]\d+)?))\s*(?:de\s+)?(\p{L}+)(?![\p{L}\d])(\.(?=\s*[\p{Ll},]))?/gu;

/** Expands cooking abbreviations after a quantity: "2 cdas" -> "2 cucharadas", "½ kg" -> "medio kilo", "180 °C" -> "180 grados". */
export function speakable(text: string): string {
  return text
    .replace(
      /(?<![\d.,])(\d+(?:[.,]\d+)?)\s*°\s*C?(?![\p{L}])/gu,
      (_, n: string) => `${n} ${parseQuantity(n)?.value === 1 ? "grado" : "grados"}`,
    )
    .replace(
      QUANTITY_UNIT,
      (
        match: string,
        mWhole: string | undefined,
        mFrac: string | undefined,
        gWhole: string | undefined,
        gFrac: string | undefined,
        frac: string | undefined,
        num: string | undefined,
        unit: string,
      ) => {
        const w = unitWord(unit);
        if (!w) return match;
        const whole = mWhole ?? gWhole;
        const part = mFrac ?? gFrac ?? frac;
        if (part && FRACTION[part] !== undefined) return sayFraction(whole ? Number(whole) : 0, FRACTION[part], w);
        if (!num) return match; // other fractions ("⅓") read as written
        const value = parseQuantity(num)?.value;
        return `${num} ${value === 1 ? w.one : w.many}`;
      },
    );
}

/** Markdown -> plain lines: no marks, no URLs (a link keeps only its text), no raw HTML nor what a tag encloses
 *  (the page doesn't show it either). */
function stripMarkdown(md: string): string {
  return md
    .replace(/\r\n?/g, "\n")
    .replace(/<(?:https?:|mailto:)[^>\s]*>/gi, "")
    .replace(/<([a-z][\w-]*)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<\/?[a-z][^>]*>/gi, " ")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/!?\[([^\]]*)\]\[[^\]]*\]/g, "$1")
    .replace(/^\s{0,3}\[[^\]]+\]:\s*\S+.*$/gm, "")
    .replace(/(?:https?:\/\/|www\.)\S+/gi, "")
    .replace(/\\([\\`*_{}[\]()#+\-.!>])/g, "$1")
    .replace(/^\s*(?:[-*_]\s*){3,}$/gm, "")
    .replace(/^\s*(?:>\s*)+/gm, "")
    .replace(/^\s*(?:#{1,6}\s+|[-*+•]\s+|\d+[.)]\s+)/gm, "")
    .replace(/[*`~]/g, "")
    .replace(/[_#|]/g, " ");
}

/** Markdown or plain text -> sentences, one audio phrase each; [] when nothing is left to say. */
export function toSpeech(text: string): string[] {
  return stripMarkdown(text)
    .split("\n")
    .flatMap((line) => speakable(line.replace(/\s+/g, " ").trim()).split(/(?<=[.!?:;…])\s+/))
    .map((s) => s.trim())
    .filter((s) => /[\p{L}\d]/u.test(s));
}

// ---- The Markdown tree as the page renders it ----

const VOID = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/i;

/** Nodes whose children are inline text: only there is an HTML tag split into opening and closing nodes. */
const PHRASING = new Set([
  "paragraph",
  "heading",
  "emphasis",
  "strong",
  "delete",
  "link",
  "linkReference",
  "tableCell",
]);

export type HtmlNode = { type: string; value?: string; children?: HtmlNode[] };

/** Removes raw HTML from a Markdown (mdast) tree, in place. Every `html` node goes. Block HTML (`<script>…</script>`
 *  on its own lines) is already one node, so at block level nothing else is removed: an unclosed `<div>` never hides
 *  the paragraphs after it. Inline, tags are separate nodes, so everything from an opening tag to its closing tag
 *  goes too (an unclosed tag drops the rest of its paragraph, never more). */
export function dropHtml(node: HtmlNode) {
  if (!node.children) return;
  const inline = PHRASING.has(node.type);
  const kept: HtmlNode[] = [];
  let open = "";
  for (const child of node.children) {
    if (child.type === "html") {
      if (!inline) continue;
      const html = child.value?.trim() ?? "";
      const tag = /^<(\/?)([a-z][\w-]*)/i.exec(html);
      if (open) {
        if (tag?.[1] && tag[2].toLowerCase() === open) open = "";
      } else if (tag && !tag[1] && !VOID.test(tag[2]) && !html.endsWith("/>") && !html.includes(`</${tag[2]}`)) {
        open = tag[2].toLowerCase();
      }
      continue;
    }
    if (open) continue;
    dropHtml(child);
    kept.push(child);
  }
  node.children = kept;
}

const BLOCK = /^(paragraph|heading|listItem|blockquote|code|tableRow|p|h[1-6]|li|pre|tr)$/;

export type TextNode = {
  type: string;
  value?: string;
  tagName?: string;
  depth?: number;
  ordered?: boolean | null;
  start?: number | null;
  position?: { start: { offset?: number }; end?: { offset?: number } };
  children?: TextNode[];
};

/** What a Markdown (mdast) or HTML (hast) tree says, one line per block, without marks or URLs. `say` may word a
 *  node its own way (returns undefined to keep the default). */
export function plainText(node: TextNode, say?: (node: TextNode) => string | undefined): string {
  const own = say?.(node);
  if (own !== undefined) return own;
  if (node.type === "text" || node.type === "inlineCode" || node.type === "code") return node.value ?? "";
  if (node.type === "break") return "\n";
  const text = (node.children ?? []).map((c) => plainText(c, say)).join("");
  return BLOCK.test(node.tagName ?? node.type) ? `${text}\n` : text;
}

/** The Markdown tree the web renders (same parser, raw HTML already dropped), for reading it some other way. */
export function markdownTree(md: string): TextNode {
  const tree = fromMarkdown(md);
  dropHtml(tree);
  return tree;
}

// ---- Steps and notices ----

/** "Paso N", as titled on the page. */
const stepTitle = (n: number) => `Paso ${n}`;

/** The instructions with "Paso N." before each step of a numbered list, numbered as the page shows them
 *  (from the list's start, one more per item, whatever number was written). */
export function instructionsSpeech(instructions: string): string {
  const say = (node: TextNode): string | undefined => {
    if (node.type !== "list" || !node.ordered) return undefined;
    const start = node.start ?? 1;
    return (node.children ?? []).map((item, i) => `${stepTitle(start + i)}.\n${plainText(item, say)}`).join("");
  };
  return plainText(markdownTree(instructions), say);
}

export type Step = {
  /** Where the item starts in the Markdown, to match it with the `li` that renders it. */
  offset: number;
  /** "Paso N" as shown. */
  n: number;
  text: string;
  /** `parseMinutes` of its text; 0 without an explicit time. */
  minutes: number;
};

/** `depth`: how many numbered lists enclose the item's own (0 for a top-level step). */
type Item = { node: TextNode; step: Step; depth: number };

/** Every item of every numbered list with its node, in the order of the page (nested ones after their parent). */
function stepItems(tree: TextNode): Item[] {
  const items: Item[] = [];
  const walk = (node: TextNode, depth: number) => {
    if (node.type === "list" && node.ordered) {
      const start = node.start ?? 1;
      (node.children ?? []).forEach((item, i) => {
        const text = plainText(item).replace(/\s+/g, " ").trim();
        const offset = item.position?.start.offset ?? -1;
        items.push({ node: item, depth, step: { offset, n: start + i, text, minutes: parseMinutes(text) ?? 0 } });
        walk(item, depth + 1);
      });
      return;
    }
    node.children?.forEach((c) => walk(c, depth));
  };
  walk(tree, 0);
  return items;
}

/** Every item of every numbered list, in the order of the page (nested ones after their parent), numbered as the
 *  page shows them. */
export function recipeSteps(instructions: string): Step[] {
  return stepItems(markdownTree(instructions)).map((i) => i.step);
}

/** What is said when a step's time is up: the next step on the page, or that it was the last one. */
export function stepDoneSpeech(steps: Step[], i: number): string {
  const next = steps[i + 1];
  return next
    ? `Terminó el paso ${steps[i].n}. Sigue con el paso ${next.n}: ${next.text}`
    : "Terminó el último paso. ¡Buen provecho!";
}

// ---- Ingredients ----

export type IngredientGroup = { name: string; lines: IngredientLine[] };

/** Ingredient lines grouped by `group`, groups in order of first appearance; lines without a group come first. */
export function groupIngredients(lines: IngredientLine[] | null): IngredientGroup[] {
  const groups = new Map<string, IngredientLine[]>([["", []]]);
  for (const line of lines ?? []) {
    const name = line.group?.trim() ?? "";
    groups.set(name, [...(groups.get(name) ?? []), line]);
  }
  return [...groups].filter(([, l]) => l.length > 0).map(([name, l]) => ({ name, lines: l }));
}

const foldNote = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

/** The line's note, unless its text already says it ("Perejil al gusto" with the note "al gusto"). */
export function lineNote(line: IngredientLine): string {
  const note = line.note?.trim() ?? "";
  return note && !foldNote(line.text).includes(foldNote(note)) ? note : "";
}

/** A group's name ("Para la masa:") and then each line as shown, one per line. */
export function groupSpeech({ name, lines }: IngredientGroup): string {
  const said = lines.map((l) => {
    const note = lineNote(l);
    return note ? `${l.text} (${note})` : l.text;
  });
  return [name && `${name}:`, ...said].filter(Boolean).join("\n");
}

// ---- Sections ----

export type SpeechSection = { key: string; sentences: string[] };

/** The fields of a recipe that are read aloud. */
export type SpeechRecipe = Pick<Recipe, "instructions" | "story" | "ingredient_lines" | "servings" | "yield">;
/** The fields of a note (memory, poem, story) that are read aloud. */
export type SpeechNote = Pick<Note, "title" | "body">;

const sentencesOf = (text: string | string[]) => (Array.isArray(text) ? text : [text]).flatMap(toSpeech);

/** Sections at a place of the text; at the same place, a higher `depth` (a nested step) goes first. */
type Placed = { offset: number; depth?: number; sections: SpeechSection[] };

/** Top-level nodes of a Markdown tree with each `####` and what follows it, up to the next title of level 4 or
 *  higher, gathered in an array (the `####` first); every other node stays as it is, in order. Where a `####` section
 *  ends for its ▶; the web wraps each array in a `section`. */
export function groupH4<T extends { type: string; depth?: number }>(children: T[]): (T | T[])[] {
  const out: (T | T[])[] = [];
  let section: T[] | undefined;
  for (const child of children) {
    const depth = child.type === "heading" ? (child.depth ?? 0) : 0;
    if (depth && depth <= 4) section = undefined;
    if (depth === 4) {
      section = [];
      out.push(section);
    }
    (section ?? out).push(child);
  }
  return out;
}

/** Each `####` section, as its ▶ reads it: `h4:<field>:<n>`, n counting from 1 in the text. */
function h4Sections(tree: TextNode, field: string): Placed[] {
  return groupH4(tree.children ?? [])
    .filter((g) => Array.isArray(g))
    .map((nodes, i) => ({
      offset: nodes[0].position?.start.offset ?? -1,
      sections: [{ key: `h4:${field}:${i + 1}`, sentences: toSpeech(plainText({ type: "h4Section", children: nodes })) }],
    }));
}

/** The sections a recipe or a note reads aloud, in the order of the page, each with the sentences its ▶ says:
 *  - recipe: `ingredients` (servings, yield and every group), `ingredients:<group name>` (each named group),
 *    `preparation` (all the instructions with "Paso N."), then, in the order of the instructions, `h4:instructions:<n>`
 *    and `step:<n>`, with `notice:<n>` (when that step has a time) after the step's text and its nested steps, where
 *    the page draws its box; then `h4:story:<n>`.
 *  - note: `memory` (title and body), then `h4:body:<n>`.
 *  `<n>` of a step is its position among `recipeSteps` from 1 (not the "Paso N" it shows, which repeats when a list
 *  restarts at 1); `<n>` of a `####` counts from 1 within its field. Sections with nothing to say are left out. */
export function speechSections(record: SpeechRecipe | SpeechNote): SpeechSection[] {
  if ("body" in record) {
    const body = record.body ?? "";
    return [
      { key: "memory", sentences: sentencesOf([record.title, body]) },
      ...h4Sections(markdownTree(body), "body").flatMap((p) => p.sections),
    ].filter((s) => s.sentences.length > 0);
  }

  const out: SpeechSection[] = [];
  const groups = groupIngredients(record.ingredient_lines);
  if (groups.length > 0) {
    const servings = record.servings ?? 0;
    const people = servings > 0 ? (servings === 1 ? "1 persona" : `${servings} personas`) : "";
    const yieldText = record.yield ? `Rinde ${record.yield}` : "";
    out.push({ key: "ingredients", sentences: sentencesOf([people, yieldText, ...groups.map(groupSpeech)]) });
    for (const g of groups) {
      if (g.name) out.push({ key: `ingredients:${g.name}`, sentences: toSpeech(groupSpeech(g)) });
    }
  }

  if (record.instructions) {
    out.push({ key: "preparation", sentences: toSpeech(instructionsSpeech(record.instructions)) });
    const tree = markdownTree(record.instructions);
    const items = stepItems(tree);
    const steps = items.map((i) => i.step);
    const placed: Placed[] = [
      ...h4Sections(tree, "instructions"),
      ...items.map(({ node, step }, i) => ({
        offset: step.offset,
        sections: [{ key: `step:${i + 1}`, sentences: toSpeech(plainText(node)) }],
      })),
      // A step's notice box comes after all of its text, nested steps included (where the page draws it).
      ...items.flatMap(({ node, step, depth }, i) =>
        step.minutes > 0
          ? [
              {
                offset: node.position?.end?.offset ?? step.offset,
                depth,
                sections: [{ key: `notice:${i + 1}`, sentences: toSpeech(stepDoneSpeech(steps, i)) }],
              },
            ]
          : [],
      ),
    ];
    placed.sort((a, b) => a.offset - b.offset || (b.depth ?? 0) - (a.depth ?? 0));
    out.push(...placed.flatMap((p) => p.sections));
  }

  if (record.story) out.push(...h4Sections(markdownTree(record.story), "story").flatMap((p) => p.sections));
  return out.filter((s) => s.sentences.length > 0);
}

/** Parameters of the synthesis that change the audio (e.g. Piper's sentence silence). */
export type SpeechParams = Record<string, string | number | boolean>;

/** SHA-256 (hex) of a section's sentences, the voice and the parameters: an audio whose hash matches was made from
 *  this exact text. Parameter order doesn't matter. Async because it uses Web Crypto (`crypto.subtle`), which Node
 *  and browsers both have; `node:crypto` would break the web's client bundle, which imports this package. */
export async function speechHash(sentences: string[], voice: string, params: SpeechParams = {}): Promise<string> {
  const sorted = Object.keys(params)
    .sort()
    .map((k) => [k, params[k]]);
  const data = new TextEncoder().encode(JSON.stringify([sentences, voice, sorted]));
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}
