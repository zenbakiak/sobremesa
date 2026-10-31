// Recent searches of the search panel: kept in this browser only (localStorage), never sent to the server.
// Tested in recent.test.ts.

const KEY = "sobremesa.recentSearches";
export const RECENT_LIMIT = 5;

type Store = Pick<Storage, "getItem" | "setItem">;

/** This browser's localStorage, or null where reaching it throws (cookies blocked, some private modes). Without it
 *  the panel works the same; it just remembers nothing. */
export function browserStore(): Store | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Lowercase and without accents, so "Pozole" and "pozolé" are the same search. */
const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** The stored searches, newest first. Anything that is not a list of texts (edited by hand, an old format) reads
 *  as no searches instead of breaking the panel. */
export function readRecent(store: Store | null): string[] {
  try {
    const value: unknown = JSON.parse(store?.getItem(KEY) ?? "[]");
    return Array.isArray(value)
      ? value.filter((s): s is string => typeof s === "string" && s.trim() !== "").slice(0, RECENT_LIMIT)
      : [];
  } catch {
    return [];
  }
}

/** Saves the list when the store lets it. A denied store or a full quota is not an error for the visitor: the
 *  search still happens and the list lives until the panel closes. */
function write(store: Store | null, list: string[]) {
  try {
    store?.setItem(KEY, JSON.stringify(list));
  } catch {
    // Left unsaved on purpose (see above).
  }
  return list;
}

/** Puts `q` first (once: an earlier equal search is dropped) and keeps the newest five. Returns the new list. */
export function addRecent(store: Store | null, q: string): string[] {
  const text = q.trim();
  if (!text) return readRecent(store);
  const rest = readRecent(store).filter((s) => fold(s) !== fold(text));
  return write(store, [text, ...rest].slice(0, RECENT_LIMIT));
}

export function removeRecent(store: Store | null, q: string): string[] {
  return write(
    store,
    readRecent(store).filter((s) => s !== q),
  );
}

/** The recent searches that contain what is being typed (all of them when nothing is). */
export function matchRecent(list: string[], q: string): string[] {
  const text = fold(q.trim());
  return text ? list.filter((s) => fold(s).includes(text)) : list;
}
