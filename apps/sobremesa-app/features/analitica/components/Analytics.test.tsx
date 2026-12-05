import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Analytics } from "./Analytics";

vi.mock("next/script", () => ({
  default: ({ src, id, children }: { src?: string; id?: string; children?: string }) => (
    <i data-testid="script" data-src={src} id={id}>
      {children}
    </i>
  ),
}));
vi.mock("./PostHogAnalytics", () => ({
  PostHogAnalytics: ({ settings }: { settings: { key: string } }) => (
    <i data-testid="posthog">{settings.key}</i>
  ),
}));

afterEach(() => vi.unstubAllEnvs());

describe("Analytics", () => {
  it("renders nothing without variables", () => {
    vi.stubEnv("NEXT_PUBLIC_GA_MEASUREMENT_ID", "");
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "");
    const { container } = render(<Analytics />);
    expect(container).toBeEmptyDOMElement();
  });

  it("loads gtag.js with the measurement id", () => {
    vi.stubEnv("NEXT_PUBLIC_GA_MEASUREMENT_ID", "G-TEST123");
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "");
    const { getAllByTestId, queryByTestId } = render(<Analytics />);
    const [lib, inline] = getAllByTestId("script");
    expect(lib).toHaveAttribute("data-src", "https://www.googletagmanager.com/gtag/js?id=G-TEST123");
    expect(inline.textContent).toContain(`gtag('config',"G-TEST123")`);
    expect(queryByTestId("posthog")).toBeNull();
  });

  it("mounts PostHog only with a key", () => {
    vi.stubEnv("NEXT_PUBLIC_GA_MEASUREMENT_ID", "");
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "phc_test");
    const { getByTestId, queryByTestId } = render(<Analytics />);
    expect(getByTestId("posthog")).toHaveTextContent("phc_test");
    expect(queryByTestId("script")).toBeNull();
  });
});
