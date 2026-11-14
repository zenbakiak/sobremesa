import type { CSSProperties } from "react";

const RGBA = /^rgba\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(0|1|0?\.\d+|1\.0+)\s*\)$/;

/** A recipe's color ("rgba(r, g, b, a)", set by the server from the cover; PRD-10) as the variable its page sets on
 *  the <article> and its card on the link (`--color-receta-panel`), or nothing when it is missing or not a valid
 *  `rgba(r, g, b, a)`: then the page keeps the default of globals.css and the card its own tone. */
export function recipeColorStyle(color: unknown): CSSProperties | undefined {
  const m = typeof color === "string" ? RGBA.exec(color.trim()) : null;
  if (!m) return undefined;
  const [r, g, b, a] = m.slice(1).map(Number);
  if ([r, g, b].some((c) => c === undefined || c > 255)) return undefined;
  return { "--color-receta-panel": `rgba(${r}, ${g}, ${b}, ${a})` } as CSSProperties;
}
