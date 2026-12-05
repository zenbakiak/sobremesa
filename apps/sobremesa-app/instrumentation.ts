// Runs once when the Next server starts.
import type { Instrumentation } from "next";

export async function register() {
  // A public page that fails must not leave with s-maxage (PRD-22, lib/edge-guard.ts). Node only: the proxy and the
  // pages run there.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { guardEdgeCache } = await import("./lib/edge-guard");
    guardEdgeCache();
  }
}

/** Server errors go to PostHog (docs/analitica.md, "Errores del servidor"). Node only: posthog-node needs it. */
export const onRequestError: Instrumentation.onRequestError = async (...args) => {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { reportServerError } = await import("./features/analitica/server-errors");
    await reportServerError(...args);
  }
};
