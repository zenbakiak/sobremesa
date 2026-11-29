import type { NextConfig } from "next";

const pb = new URL(process.env.NEXT_PUBLIC_PB_URL ?? "http://127.0.0.1:8090");

const config: NextConfig = {
  output: "standalone",
  transpilePackages: ["@sobremesa/shared"],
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
  },
};

export default config;
