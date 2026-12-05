// After `next build` in the image (Dockerfile): uploads the browser source maps to PostHog when the build has the CLI
// secrets (docs/analitica.md#source-maps), then deletes every .map left in .next/static so none is ever served.
// A failed upload only warns: PostHog being down or a bad key must not block a deploy.
// Run from apps/sobremesa-app: `node scripts/sourcemaps.ts`
import { spawnSync } from "node:child_process";
import { readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { POSTHOG_CLI, sourcemapCommands, sourcemapUpload } from "../features/analitica/sourcemaps.ts";

const dir = ".next/static";
const upload = sourcemapUpload(process.env);

function cli(args: string[]): boolean {
  const run = spawnSync("npx", ["--yes", POSTHOG_CLI, ...args], { stdio: "inherit" });
  if (run.error) console.warn(`PostHog source maps: could not run ${POSTHOG_CLI}: ${run.error.message}`);
  return run.status === 0;
}

if (!upload) {
  console.log(
    "PostHog source maps: no POSTHOG_CLI_TOKEN, POSTHOG_CLI_ENV_ID or POSTHOG_KEY; nothing uploaded.",
  );
} else {
  const commands = sourcemapCommands(upload, dir);
  console.log(`PostHog source maps: uploading to ${upload.host}, release ${upload.release ?? "(none)"}.`);
  const ok = cli(commands.inject) && cli(commands.upload);
  if (!ok) console.warn("PostHog source maps: upload FAILED (see above); the build goes on without them.");
}

const maps = readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".map"));
for (const f of maps) rmSync(join(dir, f));
console.log(`PostHog source maps: deleted ${maps.length} .map file(s) from ${dir}.`);
