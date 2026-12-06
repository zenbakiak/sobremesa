"use client";

import { useCallback, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ClientResponseError } from "pocketbase";
import type { Role, User } from "@sobremesa/shared";
import { pb } from "./pb";

/** The signed-in person (`users` record with their own email, role and locale, which only they get), null when
 *  anonymous, undefined until the browser has read the session: the server never knows it (it lives in
 *  localStorage), so the first render matches the server's. */
export type Session =
  | (User & { email: string; emailVisibility: boolean; updated: string; role: Role; locale: string })
  | null
  | undefined;

const listeners = new Set<() => void>();
let current: Session;

function read(): Session {
  const store = pb().authStore;
  return store.isValid && store.record?.collectionName === "users" ? (store.record as Session) : null;
}

// The SDK cancels a request when another one with the same key starts, so there is one refresh at a time.
const refreshKey = "session-refresh";

/** Asks the server for the stored record again, so a role changed by an admin (or a deleted account) shows without
 *  signing out and in (#139); the store's onChange then tells every listener. A token the server no longer accepts
 *  ends the session; a network failure keeps it. */
async function refresh() {
  if (!read()) return;
  try {
    await pb().collection("users").authRefresh({ requestKey: refreshKey });
  } catch (err) {
    if (err instanceof ClientResponseError && [401, 403, 404].includes(err.status)) pb().authStore.clear();
    else if (!(err instanceof ClientResponseError && err.isAbort))
      console.error("session: could not refresh", err);
  }
}

function subscribe(listener: () => void) {
  if (current === undefined) {
    current = read();
    // One listener for the whole app: the auth store fires on sign in, sign out and on saving one's own record.
    // Any of those drops a refresh still in flight, which would otherwise bring back the session it replaced.
    pb().authStore.onChange(() => {
      pb().cancelRequest(refreshKey);
      current = read();
      listeners.forEach((l) => l());
    });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") void refresh();
    });
    void refresh();
  }
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const snapshot = () => current;
const serverSnapshot = () => undefined;

export function useSession(): Session {
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}

/** Signs out: forgets the token, drops every cached query (they may hold private data) and goes home. */
export function useSignOut() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return useCallback(() => {
    pb().authStore.clear();
    queryClient.clear();
    router.push("/");
  }, [queryClient, router]);
}
