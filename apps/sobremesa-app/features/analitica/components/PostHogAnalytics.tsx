"use client";

import { useEffect } from "react";
import { useSession } from "@/lib/session";
import type { PostHogSettings } from "../config";

/** PostHog (ADR-0015): page views on load and on every client navigation, page leaves, autocapture and masked
 *  session replay. A signed-in person is identified by their PocketBase id only (no email, no name); signing out
 *  forgets them. */
export function PostHogAnalytics({ settings }: { settings: PostHogSettings }) {
  const session = useSession();
  // undefined until the browser has read the session; null when anonymous.
  const userId = session === undefined ? undefined : (session?.id ?? null);

  useEffect(() => {
    void import("../posthog").then(({ initPostHog }) => {
      const posthog = initPostHog(settings);
      if (userId) posthog.identify(userId);
      else if (userId === null && posthog.get_property("$user_state") === "identified") posthog.reset();
    });
  }, [settings, userId]);

  return null;
}
