import { gaMeasurementId, posthogSettings } from "../config";
import { GoogleAnalytics } from "./GoogleAnalytics";
import { PostHogAnalytics } from "./PostHogAnalytics";

/** GA4 and PostHog, each only when its build-time variable has a value (ADR-0015); without them it renders nothing. */
export function Analytics() {
  const ga = gaMeasurementId(process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID);
  const posthog = posthogSettings(process.env.NEXT_PUBLIC_POSTHOG_KEY, process.env.NEXT_PUBLIC_POSTHOG_HOST);
  return (
    <>
      {ga && <GoogleAnalytics id={ga} />}
      {posthog && <PostHogAnalytics settings={posthog} />}
    </>
  );
}
