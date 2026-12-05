// Browser source maps for PostHog error tracking (docs/analitica.md#source-maps). next.config.ts and
// scripts/sourcemaps.ts load this file with Node's own TypeScript support, so it only imports ./config.ts.
import { posthogSettings } from "./config.ts";

/** The PostHog CLI, run with `npx` only in the image's build stage; it is not a dependency of the app. */
export const POSTHOG_CLI = "@posthog/cli@0.20.2";

export type SourcemapUpload = {
  apiKey: string;
  projectId: string;
  /** The PostHog app (`https://us.posthog.com`), where the CLI uploads; not the ingestion host. */
  host: string;
  /** The commit being built (GIT_SHA), or null to upload without a release. */
  release: string | null;
};

/** What to upload, or null to build as always: no source maps at all. Needs the CLI's personal API key and project id
 *  (Docker build secrets) and the project key (NEXT_PUBLIC_POSTHOG_KEY): without it the browser reports no errors. */
export function sourcemapUpload(env: Record<string, string | undefined>): SourcemapUpload | null {
  const apiKey = env.POSTHOG_CLI_TOKEN?.trim();
  const projectId = env.POSTHOG_CLI_ENV_ID?.trim();
  const posthog = posthogSettings(env.NEXT_PUBLIC_POSTHOG_KEY, env.NEXT_PUBLIC_POSTHOG_HOST);
  if (!apiKey || !projectId || !posthog) return null;
  return { apiKey, projectId, host: posthog.uiHost, release: env.GIT_SHA?.trim() || null };
}

/** Arguments of `posthog-cli sourcemap inject` and `upload` over the browser chunks in `dir`. `upload` deletes the
 *  maps and strips their sourceMappingURL comments once they are in PostHog. */
export function sourcemapCommands(
  upload: SourcemapUpload,
  dir: string,
): { inject: string[]; upload: string[] } {
  const release = upload.release
    ? ["--release-name", "sobremesa-app", "--release-version", upload.release]
    : [];
  return {
    inject: ["--host", upload.host, "sourcemap", "inject", "--directory", dir, ...release],
    upload: ["--host", upload.host, "sourcemap", "upload", "--directory", dir, "--delete-after", ...release],
  };
}
