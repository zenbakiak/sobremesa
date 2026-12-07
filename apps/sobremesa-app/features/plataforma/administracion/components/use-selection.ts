"use client";

import { useState } from "react";
import type { RowSelectionState } from "@tanstack/react-table";

/** The rows selected in an admin table, cleared whenever its URL (page, filters, sort) changes: a selection is of the
 *  rows in view. */
export function useSelection(href: string) {
  const [state, setState] = useState<{ href: string; rows: RowSelectionState }>({ href, rows: {} });
  const rows = state.href === href ? state.rows : {};
  const set = (next: RowSelectionState) => setState({ href, rows: next });
  return [rows, set] as const;
}
