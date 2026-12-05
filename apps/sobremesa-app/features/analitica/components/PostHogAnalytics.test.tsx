import { act, render, waitFor } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pb } from "@/lib/pb";
import { reportError, track } from "@/lib/analytics";
import { signInAs } from "@/lib/test/session";
import { posthogSettings } from "../config";
import { PostHogAnalytics } from "./PostHogAnalytics";

const posthog = vi.hoisted(() => ({
  __loaded: false,
  init: vi.fn(),
  identify: vi.fn(),
  reset: vi.fn(),
  get_property: vi.fn(),
  capture: vi.fn(),
  captureException: vi.fn(),
}));
vi.mock("posthog-js", () => ({ default: posthog }));

const settings = posthogSettings("phc_test", undefined)!;

function renderFresh() {
  return render(<PostHogAnalytics settings={settings} />);
}

beforeEach(() => {
  vi.clearAllMocks();
  posthog.__loaded = false;
  posthog.init.mockImplementation(() => {
    posthog.__loaded = true;
  });
  pb().authStore.clear();
});
afterEach(() => pb().authStore.clear());

describe("PostHogAnalytics", () => {
  it("initializes PostHog once, through the /ingest proxy", async () => {
    renderFresh();
    await waitFor(() => expect(posthog.init).toHaveBeenCalledTimes(1));
    expect(posthog.init).toHaveBeenCalledWith(
      "phc_test",
      expect.objectContaining({
        api_host: "/ingest",
        ui_host: "https://us.posthog.com",
        capture_pageview: "history_change",
        capture_pageleave: true,
        capture_exceptions: true,
        session_recording: { maskAllInputs: true },
      }),
    );
    // A second mount (another layout) reuses the loaded instance.
    renderFresh();
    await waitFor(() => expect(posthog.get_property).toHaveBeenCalledTimes(2));
    expect(posthog.init).toHaveBeenCalledTimes(1);
  });

  it("sends track() and reportError() to PostHog once it has loaded", async () => {
    renderFresh();
    await waitFor(() => expect(posthog.init).toHaveBeenCalled());
    track("bookmark_toggled", { saved: true });
    const error = new Error("boom");
    reportError(error);
    expect(posthog.capture).toHaveBeenCalledWith("bookmark_toggled", { saved: true });
    expect(posthog.captureException).toHaveBeenCalledWith(error);
  });

  it("identifies a signed-in person by id only", async () => {
    signInAs({ id: "u1", name: "Ana" });
    renderFresh();
    await waitFor(() => expect(posthog.identify).toHaveBeenCalledWith("u1"));
    expect(posthog.identify.mock.calls[0]).toEqual(["u1"]);
    expect(posthog.reset).not.toHaveBeenCalled();
  });

  it("forgets the person on sign out", async () => {
    signInAs({ id: "u1", name: "Ana" });
    renderFresh();
    await waitFor(() => expect(posthog.identify).toHaveBeenCalledWith("u1"));
    posthog.get_property.mockImplementation((p: string) => (p === "$user_state" ? "identified" : undefined));
    act(() => pb().authStore.clear());
    await waitFor(() => expect(posthog.reset).toHaveBeenCalledTimes(1));
  });

  it("does not reset an anonymous visitor", async () => {
    posthog.get_property.mockReturnValue("anonymous");
    renderFresh();
    await waitFor(() => expect(posthog.init).toHaveBeenCalled());
    await waitFor(() => expect(posthog.get_property).toHaveBeenCalledWith("$user_state"));
    expect(posthog.identify).not.toHaveBeenCalled();
    expect(posthog.reset).not.toHaveBeenCalled();
  });

  it("does not forget a returning person while hydrating", async () => {
    // The server never knows the session: it renders as if there were none. Until the browser reads it, the
    // session is unknown, not "signed out", or every load of a signed-in person would reset() them.
    const container = document.createElement("div");
    container.innerHTML = renderToString(<PostHogAnalytics settings={settings} />);
    document.body.appendChild(container);
    signInAs({ id: "u1", name: "Ana" });
    posthog.get_property.mockImplementation((p: string) => (p === "$user_state" ? "identified" : undefined));
    const root = await act(async () => hydrateRoot(container, <PostHogAnalytics settings={settings} />));
    await waitFor(() => expect(posthog.identify).toHaveBeenCalledWith("u1"));
    expect(posthog.reset).not.toHaveBeenCalled();
    act(() => root.unmount());
    container.remove();
  });
});
