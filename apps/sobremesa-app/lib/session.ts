"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import posthog from "posthog-js";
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

/** Keeps browser analytics attached to PocketBase's stable user record for the lifetime of a signed-in session. */
export function PostHogIdentity() {
  const session = useSession();
  const identifiedUserId = useRef<string | undefined>(undefined);
  const posthogConfigured = Boolean(
    process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim() && process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim(),
  );

  useEffect(() => {
    if (session === undefined || !posthogConfigured) return;

    if (!session) {
      if (identifiedUserId.current) {
        posthog.reset();
        identifiedUserId.current = undefined;
      }
      return;
    }

    if (identifiedUserId.current === session.id) return;

    if (identifiedUserId.current) posthog.reset();

    posthog.identify(session.id, {
      email: session.email,
      name: session.name,
      role: session.role,
      locale: session.locale,
    });
    identifiedUserId.current = session.id;
  }, [posthogConfigured, session]);

  return null;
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
