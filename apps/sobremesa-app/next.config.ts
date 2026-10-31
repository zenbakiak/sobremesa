import type { NextConfig } from "next";

const config: NextConfig = {
  output: "standalone",
  transpilePackages: ["@sobremesa/shared"],
  // Put metadata in <head> for every client, not only Next's built-in bot list: link previews
  // (WhatsApp, Telegram, Signal, Mastodon, Pinterest…) must always see the og: tags.
  htmlLimitedBots: /.*/,
  // `make dev-app` and Playwright open the dev server at 127.0.0.1, which Next only allows when listed.
  allowedDevOrigins: ["127.0.0.1"],
};

export default config;
