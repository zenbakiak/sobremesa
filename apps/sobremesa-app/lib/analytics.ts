// Product events (docs/analitica.md). Every domain sends them through here, never through posthog-js: lib/ is the
// shared layer any feature may import, while features/analitica owns PostHog and plugs it in with connectAnalytics()
// once it has loaded it on demand. Until then, and always when PostHog is off, track() does nothing.

/** Each event and its properties: only the state of the action, never text the person wrote. */
export type AnalyticsEvents = {
  search_submitted: undefined;
  bookmark_toggled: { saved: boolean };
  content_like_toggled: { liked: boolean };
  memory_submitted: { memory_kind: string };
  recipe_submitted_for_review: { is_new_recipe: boolean };
  moderation_decision_completed: { content_kind: string; decision: "approved" | "sent_back" };
  profile_updated: { avatar_updated: boolean };
  account_deleted: undefined;
  hero_slide_saved: { action: "created" | "updated"; active: boolean };
  faq_saved: { action: "created" | "updated"; active: boolean };
};

/** What track() needs from posthog-js, so this file does not import it (it would land in the main bundle). */
export type AnalyticsClient = {
  capture(event: string, properties?: Record<string, unknown>): unknown;
  captureException(error: unknown): unknown;
};

let client: AnalyticsClient | null = null;

/** Called by features/analitica once PostHog is loaded. */
export function connectAnalytics(c: AnalyticsClient) {
  client = c;
}

/** Sends `event`; dropped while PostHog has not loaded, and always when it is off. */
export function track<E extends keyof AnalyticsEvents>(
  event: E,
  ...[properties]: AnalyticsEvents[E] extends undefined ? [] : [AnalyticsEvents[E]]
) {
  client?.capture(event, properties);
}

/** Reports an error that a boundary caught (uncaught ones PostHog captures by itself); dropped like track(). */
export function reportError(error: unknown) {
  client?.captureException(error);
}
