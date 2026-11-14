// What a memory card ("Entrada", PRD-11 §5) derives from a GET /api/sobremesa/memories item: date, tilt, tape,
// media URLs, video thumbnails and durations. Pure, so the card and the viewer agree and the rules are tested here.

import type { Embed, MemoryItem } from "@sobremesa/shared";
import { PB_URL } from "@/lib/pb";

export type EntryKind = Exclude<MemoryItem["kind"], "">;

/** The kind a card shows: older notes without one read as a memory. */
export const entryKind = (item: Pick<MemoryItem, "kind">): EntryKind => item.kind || "memory";

// In Monterrey's time, so the server and the browser print the same day.
const day = new Intl.DateTimeFormat("es-MX", {
  day: "numeric",
  month: "long",
  timeZone: "America/Monterrey",
});
const dayYear = new Intl.DateTimeFormat("es-MX", { dateStyle: "long", timeZone: "America/Monterrey" });

/** "10 de noviembre" on the card, "10 de noviembre de 2026" in the viewer; "" for a missing or unreadable date.
 *  PocketBase writes "2026-11-14 18:03:12.511Z" (a space, not a T). */
export function entryDate(publishedAt: string, withYear = false) {
  const date = new Date(publishedAt.replace(" ", "T"));
  if (!publishedAt || Number.isNaN(date.getTime())) return "";
  return (withYear ? dayYear : day).format(date);
}

/** The card's tilt in degrees, from −1.5 to 1.4 in tenths, the same for an id on every load (decision 12). */
export function entryTilt(id: string) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (h % 30) / 10 - 1.5;
}

/** Orange tape on memories and poems (and older stories), blue on the rest (decision 12). */
export const entryTape = (kind: EntryKind) =>
  kind === "memory" || kind === "poem" || kind === "story" ? "orange" : "blue";

/** Absolute URL of a media file (the API gives it relative to the server), optionally a thumbnail. */
export const mediaSrc = (url: string, thumb?: string) =>
  `${PB_URL.replace(/\/$/, "")}${url}${thumb ? `${url.includes("?") ? "&" : "?"}thumb=${thumb}` : ""}`;

/** YouTube's still for an embed (the id is the last segment of the server-built `src`); null for Vimeo, whose
 *  still needs a request to its API, and for anything else. */
export function embedThumb(embed: Pick<Embed, "provider" | "src">) {
  if (embed.provider !== "youtube") return null;
  const id = embed.src.split("?")[0].split("/").pop();
  return id && /^[\w-]{6,20}$/.test(id) ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null;
}

/** "0:48", "12:05", "1:02:03"; "" until the length is known (NaN, Infinity: a stream without a header). */
export function formatDuration(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "";
  const s = Math.round(seconds);
  const [h, m, r] = [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60];
  const pad = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(r)}` : `${m}:${pad(r)}`;
}

/** The next carousel position, wrapping around both ends. */
export const wrapIndex = (i: number, n: number) => (n ? (i + n) % n : 0);
