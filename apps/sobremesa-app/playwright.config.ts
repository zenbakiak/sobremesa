import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:3001";

// Flows that read data also need `make dev-server` running (ADR-0012); the app itself starts here.
// globalSetup seeds "e2e-" records with the superuser of the repo's .env; globalTeardown deletes them.
export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  globalTeardown: "./e2e/global-teardown.ts",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  use: { baseURL, trace: "on-first-retry" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // E2E_START=true runs the last `pnpm build` instead: the router only prefetches in production (navegacion.spec.ts).
  webServer: {
    command: process.env.E2E_START === "true" ? "pnpm start" : "pnpm dev",
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
