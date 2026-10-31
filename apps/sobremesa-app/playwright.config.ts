import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:3001";

// Flows that read data also need `make dev-server` running (ADR-0012); the app itself starts here.
export default defineConfig({
  testDir: "./e2e",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  use: { baseURL, trace: "on-first-retry" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: { command: "pnpm dev", url: baseURL, reuseExistingServer: !process.env.CI, timeout: 120_000 },
});
