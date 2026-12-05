import { PostHog } from "posthog-node";
import type { Instrumentation } from "next";
import { posthogSettings } from "./config";

type OnRequestError = Instrumentation.onRequestError;

let client: { posthog: PostHog; key: string } | null | undefined;

/** The server's PostHog client (ADR-0015), created on the first error and reused; null without POSTHOG_KEY. Reads
 *  POSTHOG_KEY/POSTHOG_HOST at run time: Next inlines NEXT_PUBLIC_* into the server bundle at build time. It sends
 *  to the real host: /ingest is only the browser's way in. */
function serverPostHog() {
  if (client === undefined) {
    const settings = posthogSettings(process.env.POSTHOG_KEY, process.env.POSTHOG_HOST);
    client = settings
      ? { posthog: new PostHog(settings.key, { host: settings.host }), key: settings.key }
      : null;
  }
  return client;
}

/** The distinct id of posthog-js's cookie (`ph_<key>_posthog`): the PocketBase id once the person signed in, the
 *  browser's anonymous id before. Only that id leaves the cookie. The PocketBase session lives in localStorage, so
 *  this cookie is the only link the server has to the person. */
export function browserDistinctId(cookie: string | string[] | undefined, key: string): string | undefined {
  const name = `ph_${key}_posthog=`;
  const pair = [cookie ?? []]
    .flat()
    .flatMap((c) => c.split(";"))
    .map((c) => c.trim())
    .find((c) => c.startsWith(name));
  if (!pair) return undefined;
  try {
    const id: unknown = JSON.parse(decodeURIComponent(pair.slice(name.length))).distinct_id;
    return typeof id === "string" && id ? id : undefined;
  } catch {
    return undefined;
  }
}

/** Sends a server error to PostHog as `$exception`, with where it happened and nothing of the request but its path
 *  and method (no headers, cookies or body). Never throws: a PostHog failure is logged and the request goes on. */
export async function reportServerError(...[err, request, context]: Parameters<OnRequestError>) {
  try {
    const ph = serverPostHog();
    if (!ph) return;
    const digest =
      typeof err === "object" && err !== null && "digest" in err ? String(err.digest) : undefined;
    await ph.posthog.captureExceptionImmediate(err, {
      distinctId: browserDistinctId(request.headers.cookie, ph.key),
      properties: {
        routerKind: context.routerKind,
        routePath: context.routePath,
        routeType: context.routeType,
        renderSource: context.renderSource,
        revalidateReason: context.revalidateReason,
        path: request.path,
        method: request.method,
        ...(digest ? { digest } : {}),
      },
    });
  } catch (error) {
    console.error("PostHog: could not report a server error", error);
  }
}
