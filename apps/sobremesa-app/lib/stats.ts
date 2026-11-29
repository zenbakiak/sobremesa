// Impressions, views and hearts (server/stats.go, docs/api.md), as in apps/web/lib/stats.ts.
// Anonymous visitors send a random id of their own in X-Visitor; signed-in people their session (pb() sends it).

import { queryOptions } from "@tanstack/react-query";
import type { Stats } from "@sobremesa/shared";
import { pb } from "./pb";
import { randomId } from "./random-id";

type WithId = { id: string };

/** Targets as the server names them (server/stats.go). A gallery photo is its recipe plus the file name. */
export const recipeTarget = (r: WithId, photo?: string) => `recipes/${r.id}${photo ? `/${photo}` : ""}`;
export const noteTarget = (n: WithId) => `notes/${n.id}`;

const VISITOR_KEY = "sobremesa.visitor";

/** Random id kept in localStorage so anonymous hearts can be undone and views count once a day. */
export function visitorId(store: Pick<Storage, "getItem" | "setItem">, random = randomId) {
  let id = store.getItem(VISITOR_KEY);
  if (!id || !/^[\w-]{16,64}$/.test(id)) {
    id = random();
    store.setItem(VISITOR_KEY, id);
  }
  return id;
}

const memory = new Map<string, string>();

/** localStorage, or a map that lasts until the tab closes where the browser denies it (cookies blocked). */
export function visitorStore(): Pick<Storage, "getItem" | "setItem"> {
  try {
    return window.localStorage;
  } catch {
    return { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => void memory.set(k, v) };
  }
}

function api<T>(path: string, init: { method?: string; body?: unknown } = {}) {
  return pb().send<T>(path, {
    ...init,
    headers: { "X-Visitor": visitorId(visitorStore()) },
    requestKey: null,
  });
}

/** Records events; failures are ignored (stats never break a page). */
export function track(event: "impression" | "view", targets: string[]) {
  if (targets.length)
    api("/api/sobremesa/track", { method: "POST", body: { event, targets } }).catch(() => {});
}

const EMPTY: Stats = { impressions: 0, views: 0, likes: 0, liked: false };

/** Public totals of one target plus whether the caller gave it a heart. */
export const statsQuery = (target: string) =>
  queryOptions({
    queryKey: ["stats", target],
    queryFn: async () => {
      const res = await api<Record<string, Stats>>(
        `/api/sobremesa/stats?targets=${encodeURIComponent(target)}`,
      );
      return res[target] ?? EMPTY;
    },
  });

/** Gives (liked = true) or takes back a heart; idempotent on the server. */
export const like = (target: string, liked: boolean) =>
  api<Pick<Stats, "likes" | "liked">>("/api/sobremesa/like", { method: "POST", body: { target, liked } });

const UNITS: [number, string][] = [
  [1e9, "B"],
  [1e6, "M"],
  [1e3, "k"],
];

/** A count as a heart badge shows it: as is under 1000, else in k, M or B with one decimal, cut (not rounded, so
 *  it never shows more than there is) and without ".0": 1999 → "1.9k", 1000000 → "1M". */
export function formatCount(n: number) {
  const unit = UNITS.find(([size]) => n >= size);
  if (!unit) return String(n);
  const [size, suffix] = unit;
  const tenths = Math.floor(n / (size / 10));
  const decimal = tenths % 10;
  return `${Math.floor(tenths / 10)}${decimal ? `.${decimal}` : ""}${suffix}`;
}
