"use client";

import { useEffect } from "react";
import { track } from "@/lib/stats";

/** Records one view of `target` when a detail page opens (the server counts it once per person and day). */
export function TrackView({ target }: { target: string }) {
  useEffect(() => track("view", [target]), [target]);
  return null;
}
