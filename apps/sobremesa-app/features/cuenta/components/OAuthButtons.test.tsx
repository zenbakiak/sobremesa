import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pb, PB_URL } from "@/lib/pb";
import { server } from "@/lib/test/msw";
import es from "@/messages/es.json";
import { requestKey } from "../oauth";
import { OAuthButtons } from "./OAuthButtons";
import { SignUpForm } from "./SignUpForm";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const google = {
  name: "google",
  displayName: "Google",
  state: "s",
  authURL: "https://accounts.google.com/a?",
};
const continueWithGoogle = es["auth.oauth"].replace("{provider}", "Google");

function withProviders(providers: object[]) {
  server.use(
    http.get(`${PB_URL}/api/collections/users/auth-methods`, () =>
      HttpResponse.json({ oauth2: { enabled: providers.length > 0, providers } }),
    ),
  );
}

const renderWithQuery = (ui: React.ReactElement, client = new QueryClient()) =>
  render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);

const popup = { closed: false, close: vi.fn(), location: { href: "" } };

beforeEach(() => {
  popup.close.mockReset();
  vi.spyOn(window, "open").mockReturnValue(popup as unknown as Window);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("OAuthButtons", () => {
  it("shows «Continuar con Google» with Google's logo when Google is enabled", async () => {
    withProviders([google]);
    renderWithQuery(<OAuthButtons />);
    const button = await screen.findByRole("button", { name: continueWithGoogle });
    expect(button.querySelector("svg[aria-hidden='true']")).toBeInTheDocument();
    expect(screen.getByText(es["auth.or"])).toBeInTheDocument();
  });

  it("shows nothing when no provider is enabled", async () => {
    let asked = false;
    server.use(
      http.get(`${PB_URL}/api/collections/users/auth-methods`, () => {
        asked = true;
        return HttpResponse.json({ oauth2: { enabled: false, providers: [] } });
      }),
    );
    const { container } = renderWithQuery(<OAuthButtons />);
    await vi.waitFor(() => expect(asked).toBe(true));
    expect(container).toBeEmptyDOMElement();
  });

  it("starts one Google sign-in per click and disables the button meanwhile", async () => {
    withProviders([google]);
    const auth = vi.spyOn(pb().collection("users"), "authWithOAuth2").mockReturnValue(new Promise(() => {}));
    renderWithQuery(<OAuthButtons />);
    const button = await screen.findByRole("button", { name: continueWithGoogle });
    await userEvent.click(button);
    await userEvent.click(button);
    expect(auth).toHaveBeenCalledTimes(1);
    expect(auth).toHaveBeenCalledWith(expect.objectContaining({ provider: "google" }));
    expect(button).toBeDisabled();
  });

  it("explains a failed sign-in under the button and lets the person retry", async () => {
    withProviders([google]);
    vi.spyOn(pb().collection("users"), "authWithOAuth2").mockRejectedValue(new Error("boom"));
    renderWithQuery(<OAuthButtons />);
    const button = await screen.findByRole("button", { name: continueWithGoogle });
    await userEvent.click(button);
    expect(await screen.findByRole("alert")).toHaveTextContent(es["auth.oauthFailed"]);
    expect(button).toBeEnabled();
  });

  it("leaving the page mid-attempt closes the popup and cancels the sign-in", async () => {
    withProviders([google]);
    vi.spyOn(pb().collection("users"), "authWithOAuth2").mockReturnValue(new Promise(() => {}));
    const cancel = vi.spyOn(pb(), "cancelRequest");
    // No garbage-collection timer from TanStack Query on unmount: every timer left would be ours.
    const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
    const { unmount } = renderWithQuery(<OAuthButtons />, client);
    const button = await screen.findByRole("button", { name: continueWithGoogle });
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    fireEvent.click(button);
    expect(vi.getTimerCount()).toBe(1); // the popup watch
    unmount();
    await vi.waitFor(() => expect(popup.close).toHaveBeenCalled());
    expect(cancel).toHaveBeenCalledWith(requestKey);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("explains a blocked popup", async () => {
    withProviders([google]);
    vi.mocked(window.open).mockReturnValue(null);
    renderWithQuery(<OAuthButtons />);
    await userEvent.click(await screen.findByRole("button", { name: continueWithGoogle }));
    expect(await screen.findByRole("alert")).toHaveTextContent(es["auth.oauthBlocked"]);
  });

  it("shows Google and Facebook in the order they come, Facebook in Meta's blue with its white logo", async () => {
    withProviders([google, { ...google, name: "facebook", displayName: "Facebook" }]);
    renderWithQuery(<OAuthButtons />);
    const facebook = await screen.findByRole("button", {
      name: es["auth.oauth"].replace("{provider}", "Facebook"),
    });
    const buttons = screen.getAllByRole("button");
    expect(buttons.map((b) => b.textContent)).toEqual([continueWithGoogle, facebook.textContent]);
    expect(facebook).toHaveClass("bg-facebook", "text-white");
    expect(facebook).not.toHaveClass("bg-background");
    expect(facebook.querySelector("svg[aria-hidden='true'] path")).toHaveAttribute("fill", "currentColor");
    expect(buttons[0]).not.toHaveClass("bg-facebook");
  });

  it("keeps a plain button for other providers", async () => {
    withProviders([{ ...google, name: "github", displayName: "GitHub" }]);
    renderWithQuery(<OAuthButtons />);
    const button = await screen.findByRole("button", {
      name: es["auth.oauth"].replace("{provider}", "GitHub"),
    });
    expect(button.querySelector("svg")).not.toBeInTheDocument();
  });
});

describe("SignUpForm", () => {
  it("offers Google above the email form when it is enabled", async () => {
    withProviders([google]);
    renderWithQuery(<SignUpForm next="/" />);
    const button = await screen.findByRole("button", { name: continueWithGoogle });
    const submit = screen.getByRole("button", { name: es["auth.submitSignUp"] });
    expect(button.compareDocumentPosition(submit) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
