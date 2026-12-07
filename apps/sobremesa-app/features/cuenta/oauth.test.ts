import { ClientResponseError } from "pocketbase";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pb } from "@/lib/pb";
import { CLOSED_GRACE_MS, requestKey, signInWithOAuth } from "./oauth";

let cancel: ReturnType<typeof vi.spyOn>;
type FakePopup = { closed: boolean; close: () => void; location: { href: string } };
let popup: FakePopup;

beforeEach(() => {
  vi.useFakeTimers();
  popup = { closed: false, close: vi.fn(), location: { href: "" } };
  vi.spyOn(window, "open").mockReturnValue(popup as unknown as Window);
  cancel = vi.spyOn(pb(), "cancelRequest");
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const authWith = (impl: () => Promise<never>) =>
  vi.spyOn(pb().collection("users"), "authWithOAuth2").mockImplementation(impl);

describe("signInWithOAuth", () => {
  it("opens the popup first and sends it to the provider's page", async () => {
    const auth = vi.spyOn(pb().collection("users"), "authWithOAuth2").mockImplementation(async (options) => {
      await options.urlCallback?.("https://accounts.google.com/o/oauth2/auth?state=x");
      return { token: "t", record: { id: "u1" } } as never;
    });
    const outcome = signInWithOAuth("google");
    expect(window.open).toHaveBeenCalledTimes(1);
    expect(auth).toHaveBeenCalledWith(expect.objectContaining({ provider: "google" }));
    await expect(outcome).resolves.toBe("ok");
    expect(cancel).not.toHaveBeenCalled();
    expect(popup.location.href).toBe("https://accounts.google.com/o/oauth2/auth?state=x");
    expect(popup.close).toHaveBeenCalled();
  });

  it("reports a blocked popup without calling PocketBase", async () => {
    vi.mocked(window.open).mockReturnValue(null);
    const auth = authWith(() => new Promise(() => {}));
    await expect(signInWithOAuth("google")).resolves.toBe("blocked");
    expect(auth).not.toHaveBeenCalled();
  });

  it("reports a failed sign-in", async () => {
    authWith(() => Promise.reject(new Error("State parameters don't match.")));
    await expect(signInWithOAuth("google")).resolves.toBe("failed");
  });

  it("tells a suspended account apart from a failed sign-in", async () => {
    // The SDK wraps the server's answer of the code exchange in another ClientResponseError.
    const answer = (data: object) =>
      new ClientResponseError(
        new ClientResponseError({ status: 403, response: { status: 403, message: "No.", data } }),
      );
    authWith(() =>
      Promise.reject(answer({ account: { code: "account_suspended", message: "Suspendida." } })),
    );
    await expect(signInWithOAuth("google")).resolves.toBe("suspended");
    authWith(() => Promise.reject(answer({})));
    await expect(signInWithOAuth("google")).resolves.toBe("failed");
  });

  it("reports a popup the person closed, once the grace period is over", async () => {
    authWith(() => new Promise(() => {}));
    let outcome: string | undefined;
    void signInWithOAuth("google").then((o) => (outcome = o));
    popup.closed = true;
    await vi.advanceTimersByTimeAsync(500 + CLOSED_GRACE_MS - 1);
    expect(outcome).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    expect(outcome).toBe("closed");
    // Cancelling the key is what makes the SDK unsubscribe from realtime.
    expect(cancel).toHaveBeenCalledWith(requestKey);
    expect(popup.close).toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("stops at once when aborted from outside, leaving nothing behind", async () => {
    authWith(() => new Promise(() => {}));
    const controller = new AbortController();
    const outcome = signInWithOAuth("google", controller.signal);
    controller.abort();
    await expect(outcome).resolves.toBe("aborted");
    expect(cancel).toHaveBeenCalledWith(requestKey);
    expect(popup.close).toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("cleans up after a failed sign-in too", async () => {
    authWith(() => Promise.reject(new Error("boom")));
    await signInWithOAuth("google");
    expect(cancel).toHaveBeenCalledWith(requestKey);
    expect(popup.close).toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("a popup that closes itself as the sign-in finishes is a success, not a cancellation", async () => {
    let finish!: () => void;
    authWith(() => new Promise<never>((resolve) => (finish = () => resolve({} as never))));
    const outcome = signInWithOAuth("google");
    popup.closed = true;
    await vi.advanceTimersByTimeAsync(1000);
    finish();
    await expect(outcome).resolves.toBe("ok");
  });
});
