"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

// Ingredients a person ticked on a recipe ("ya lo tengo"), remembered in this browser per recipe. The server and the
// first client render show every line unticked (server snapshot); the saved ticks apply right after hydration.

const listeners = new Set<() => void>();
/** Where the browser denies localStorage (cookies blocked) the ticks live in memory: lost on reload, still usable. */
const memory = new Map<string, string>();

export const checkedLinesKey = (recipeId: string) => `sobremesa:ingredientes:${recipeId}`;

function read(key: string): string {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return memory.get(key) ?? "";
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    memory.set(key, value);
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener); // other tabs
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Saved ids, ignoring anything that is not a list of strings (an old or hand-edited value). */
function parse(raw: string): Set<string> {
  try {
    const value: unknown = JSON.parse(raw);
    return new Set(Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : []);
  } catch {
    return new Set();
  }
}

/** Ticked line ids of a recipe and a setter that remembers them. */
export function useCheckedLines(recipeId: string) {
  const key = checkedLinesKey(recipeId);
  const raw = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => "",
  );
  const checked = useMemo(() => parse(raw), [raw]);
  const setChecked = useCallback(
    (id: string, on: boolean) => {
      const next = parse(read(key));
      if (on) next.add(id);
      else next.delete(id);
      write(key, JSON.stringify([...next]));
    },
    [key],
  );
  return [checked, setChecked] as const;
}
