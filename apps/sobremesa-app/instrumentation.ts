import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { BatchLogRecordProcessor, LoggerProvider } from "@opentelemetry/sdk-logs";

const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim().replace(/\/$/, "");
const isConfigured = Boolean(token && host);

if (!isConfigured && process.env.NODE_ENV !== "production") {
  const missingVariable = token ? "NEXT_PUBLIC_POSTHOG_HOST" : "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN";

  console.warn(
    `${missingVariable} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missingVariable} is configured`,
  );
}

export const posthogLoggerProvider = new LoggerProvider({
  resource: resourceFromAttributes({
    "service.name": "sobremesa-app",
    "deployment.environment": process.env.NODE_ENV ?? "development",
  }),
  processors: isConfigured
    ? [
        new BatchLogRecordProcessor({
          exporter: new OTLPLogExporter({
            url: `${host}/i/v1/logs`,
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          }),
        }),
      ]
    : [],
});

// Intentionally use this provider directly instead of the global logs API so these records always use this exporter.
export const posthogLogger = posthogLoggerProvider.getLogger("sobremesa.posthog");

export function register() {
  // Logs are only emitted by server modules, and the provider sends them asynchronously.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    process.once("beforeExit", () => {
      void posthogLoggerProvider.shutdown().catch(() => {});
    });
  }
}
