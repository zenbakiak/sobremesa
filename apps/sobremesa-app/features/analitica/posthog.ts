import posthog from "posthog-js";
import { POSTHOG_PROXY, type PostHogSettings } from "./config";

/** The PostHog instance, initialized on the first call (ADR-0015). Imported on demand by PostHogAnalytics, so
 *  posthog-js only reaches the browser when PostHog is on. */
export function initPostHog(settings: PostHogSettings) {
  if (!posthog.__loaded)
    posthog.init(settings.key, {
      api_host: POSTHOG_PROXY,
      ui_host: settings.uiHost,
      capture_pageview: "history_change",
      capture_pageleave: true,
      autocapture: true,
      session_recording: { maskAllInputs: true },
      person_profiles: "identified_only",
    });
  return posthog;
}
