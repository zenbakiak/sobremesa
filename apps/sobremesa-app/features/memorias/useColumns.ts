"use client";

import { useSyncExternalStore } from "react";
import { COLUMN_QUERIES } from "./album";

function subscribe(onChange: () => void) {
  const queries = Object.values(COLUMN_QUERIES).map((q) => window.matchMedia?.(q));
  queries.forEach((m) => m?.addEventListener("change", onChange));
  return () => queries.forEach((m) => m?.removeEventListener("change", onChange));
}

function columns() {
  const matches = (q: string) => window.matchMedia?.(q).matches ?? false;
  if (matches(COLUMN_QUERIES.three)) return 3;
  return matches(COLUMN_QUERIES.two) ? 2 : 1;
}

/** How many columns the album board has at the window's width: 3, 2 or 1. The server renders the desktop's 3. */
export function useColumns() {
  return useSyncExternalStore(subscribe, columns, () => 3);
}
