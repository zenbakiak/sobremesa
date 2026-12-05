// Which analytics tools are on (ADR-0015): each one only when its NEXT_PUBLIC_* variable has a value at build time.
// next.config.ts loads this file with Node's own TypeScript support, so it imports nothing.

/** Where the browser sends PostHog's requests: our own origin, proxied by the rewrites below so blockers don't cut it. */
export const POSTHOG_PROXY = "/ingest";

export const DEFAULT_POSTHOG_HOST = "https://us.i.posthog.com";

export type PostHogSettings = {
  key: string;
  /** Ingestion host (`https://us.i.posthog.com`), the destination of /ingest. */
  host: string;
  /** Where PostHog serves its scripts (recorder, toolbar), the destination of /ingest/static. */
  assetsHost: string;
  /** The PostHog app, for links that the SDK builds (toolbar, replays). */
  uiHost: string;
};

/** GA4 measurement id, or null when GA is off. Throws on a value that is not a `G-` id: it goes into an inline
 *  script, and next.config.ts calls this so a bad value fails the build instead of every page. */
export function gaMeasurementId(value: string | undefined): string | null {
  const id = value?.trim();
  if (!id) return null;
  if (!/^G-[A-Z0-9]+$/.test(id))
    throw new Error(`NEXT_PUBLIC_GA_MEASUREMENT_ID must look like G-XXXXXXX, got "${id}"`);
  return id;
}

/** PostHog settings, or null when there is no project key. The US and EU clouds serve their assets and app from
 *  other hosts; any other host (self-hosted) serves everything itself. */
export function posthogSettings(key: string | undefined, host: string | undefined): PostHogSettings | null {
  const k = key?.trim();
  if (!k) return null;
  const raw = host?.trim() || DEFAULT_POSTHOG_HOST;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`NEXT_PUBLIC_POSTHOG_HOST must be a URL like ${DEFAULT_POSTHOG_HOST}, got "${raw}"`);
  }
  const origin = url.origin;
  const cloud = url.hostname.match(/^(us|eu)\.i\.posthog\.com$/);
  if (!cloud) return { key: k, host: origin, assetsHost: origin, uiHost: origin };
  return {
    key: k,
    host: origin,
    assetsHost: `https://${cloud[1]}-assets.i.posthog.com`,
    uiHost: `https://${cloud[1]}.posthog.com`,
  };
}

/** Rewrites that proxy /ingest to PostHog; none when PostHog is off. /ingest/static goes first: it is the more
 *  specific path and lives on the assets host. */
export function posthogRewrites(settings: PostHogSettings | null) {
  if (!settings) return [];
  return [
    { source: `${POSTHOG_PROXY}/static/:path*`, destination: `${settings.assetsHost}/static/:path*` },
    { source: `${POSTHOG_PROXY}/:path*`, destination: `${settings.host}/:path*` },
  ];
}
