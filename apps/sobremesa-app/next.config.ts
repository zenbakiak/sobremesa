import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";
import { gaMeasurementId, posthogRewrites, posthogSettings } from "./features/analitica/config.ts";
import { sourcemapUpload } from "./features/analitica/sourcemaps.ts";

const pb = new URL(process.env.NEXT_PUBLIC_PB_URL ?? "http://127.0.0.1:8090");

// Analytics (ADR-0015): a bad GA id or PostHog host fails the build here. PostHog goes through our own /ingest.
gaMeasurementId(process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID);
const posthog = posthogSettings(process.env.NEXT_PUBLIC_POSTHOG_KEY, process.env.NEXT_PUBLIC_POSTHOG_HOST);

const config: NextConfig = {
  output: "standalone",
  // PRD-22: 'use cache' on the public reads (lib/cache.ts), kept in Valkey by lib/cache-handler.ts (Node loads it as
  // is at runtime; it does nothing unless ENABLE_CACHE=true).
  cacheComponents: true,
  cacheHandlers: { default: fileURLToPath(new URL("./lib/cache-handler.ts", import.meta.url)) },
  // Pages block on their data by design (instant = false in app/layout.tsx): validate only the segments that ask.
  // varyParams off: a /_tree prefetch of /recetas/[slug] (and every page that reads its params after connection())
  // reports that its segments depend on no param, so the router kept the page of the last recipe prefetched for every
  // slug: clicking a card opened another recipe (e2e/navegacion.spec.ts).
  experimental: { instantInsights: { validationLevel: "manual-warning" }, varyParams: false },
  transpilePackages: ["@sobremesa/shared"],
  // Always inlined, even when unset: then the build drops the hero's parallax import (features/inicio) and its model
  // and wasm (~53 MB) stay out of .next/static. Left as process.env, the import would survive.
  env: { NEXT_PUBLIC_HERO_PARALLAX: process.env.NEXT_PUBLIC_HERO_PARALLAX ?? "" },
  // Browser source maps only when the image build will upload them to PostHog; scripts/sourcemaps.ts deletes them
  // right after, so Next never serves one (docs/analitica.md#source-maps).
  productionBrowserSourceMaps: sourcemapUpload(process.env) !== null,
  // Put metadata in <head> for every client, not only Next's built-in bot list: link previews
  // (WhatsApp, Telegram, Signal, Mastodon, Pinterest…) must always see the og: tags.
  htmlLimitedBots: /.*/,
  // `make dev-app` and Playwright open the dev server at 127.0.0.1, which Next only allows when listed; zen-omarchy
  // is the dev machine as reached over Tailscale (PRD-21).
  allowedDevOrigins: ["127.0.0.1", "zen-omarchy", "0.0.0.0"],
  // The contact lives at the foot of the FAQ (PRD-16); the footer and the menu still link to /contacto.
  // /nuestra-historia became /nosotrxs (PRD-19).
  redirects: async () => [
    { source: "/contacto", destination: "/preguntas-frecuentes#contacto", permanent: true },
    { source: "/nuestra-historia", destination: "/nosotrxs", permanent: true },
  ],
  // PostHog's API paths end in a slash (/ingest/e/); Next would redirect them away. Only with PostHog on.
  ...(posthog && { skipTrailingSlashRedirect: true }),
  rewrites: async () => posthogRewrites(posthog),
  images: {
    // Covers come from PocketBase's file API (lib/pb.ts fileUrl). An object, not a URL: a URL pins the query
    // string to empty and would reject thumbnails (?thumb=600x400).
    remotePatterns: [
      {
        protocol: pb.protocol === "https:" ? "https" : "http",
        hostname: pb.hostname,
        port: pb.port,
        pathname: `${pb.pathname.replace(/\/$/, "")}/api/files/**`,
      },
    ],
    // The local PocketBase lives on 127.0.0.1, which the optimizer refuses by default (SSRF guard); only in dev.
    dangerouslyAllowLocalIP: process.env.NODE_ENV === "development",
    // docker compose on a laptop (PUBLIC_PB_URL=http://localhost:8090): inside the app container localhost is the
    // container itself, so the optimizer can't reach the photos; the browser loads them straight from PocketBase.
    unoptimized: process.env.NODE_ENV === "production" && ["localhost", "127.0.0.1"].includes(pb.hostname),
  },
};

export default config;
