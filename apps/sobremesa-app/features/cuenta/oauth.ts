import { pb } from "@/lib/pb";
import { isSuspended } from "./server-errors";

export type OAuthOutcome = "ok" | "closed" | "blocked" | "failed" | "suspended" | "aborted";

// Cancelling this key makes the SDK drop its realtime subscription (its abort handler unsubscribes).
export const requestKey = "oauth2";
// PocketBase's redirect page closes the popup itself on success, a moment before the code exchange finishes; a
// closed popup only counts as "closed by the person" if the sign-in has not settled after this long.
export const CLOSED_GRACE_MS = 3000;
const POLL_MS = 500;

/** Signs in (or up: in OAuth2 it is the same) with `provider` in a popup. Call it straight from the click handler,
 *  with no `await` before it, or the browser blocks the popup. The SDK cannot tell when the person closes the
 *  popup, so it is opened here and watched. `signal` stops the attempt (the page went away). Every outcome but
 *  "ok" leaves nothing behind: no popup, no timer, no realtime connection. Never rejects. */
export function signInWithOAuth(provider: string, signal?: AbortSignal): Promise<OAuthOutcome> {
  const popup = window.open("", "sobremesa_oauth2", "popup,width=500,height=640");
  if (!popup) return Promise.resolve("blocked");

  const signIn = pb()
    .collection("users")
    .authWithOAuth2({
      provider,
      requestKey,
      urlCallback: (url) => {
        popup.location.href = url;
      },
    })
    .then(
      (): OAuthOutcome => "ok",
      (err): OAuthOutcome => (isSuspended(err) ? "suspended" : "failed"),
    );

  let timer: ReturnType<typeof setTimeout>;
  const closed = new Promise<OAuthOutcome>((resolve) => {
    const watch = () => {
      timer = popup.closed
        ? setTimeout(() => resolve("closed"), CLOSED_GRACE_MS)
        : setTimeout(watch, POLL_MS);
    };
    watch();
  });
  const aborted = new Promise<OAuthOutcome>((resolve) => {
    if (signal?.aborted) resolve("aborted");
    signal?.addEventListener("abort", () => resolve("aborted"), { once: true });
  });

  return Promise.race([signIn, closed, aborted]).then((outcome) => {
    clearTimeout(timer);
    popup.close();
    if (outcome !== "ok") pb().cancelRequest(requestKey);
    return outcome;
  });
}
