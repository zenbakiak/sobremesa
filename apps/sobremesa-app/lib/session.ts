"use client";

import { useCallback, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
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

function subscribe(listener: () => void) {
  if (current === undefined) {
    current = read();
    // One listener for the whole app: the auth store fires on sign in, sign out and on saving one's own record.
    pb().authStore.onChange(() => {
      current = read();
      listeners.forEach((l) => l());
    });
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
