import posthog from "posthog-js";
import { connectAnalytics } from "@/lib/analytics";
import { POSTHOG_PROXY, type PostHogSettings } from "./config";

/** The PostHog instance, initialized on the first call (ADR-0015), and the client of track() (lib/analytics.ts) from
 *  then on. Imported on demand by PostHogAnalytics, so posthog-js only reaches the browser when PostHog is on. */
export function initPostHog(settings: PostHogSettings) {
  if (!posthog.__loaded)
    posthog.init(settings.key, {
      api_host: POSTHOG_PROXY,
      ui_host: settings.uiHost,
      capture_pageview: "history_change",
      capture_pageleave: true,
      capture_exceptions: true,
      autocapture: true,
      session_recording: { maskAllInputs: true },
      person_profiles: "identified_only",
    });
  connectAnalytics(posthog);
  return posthog;
}
