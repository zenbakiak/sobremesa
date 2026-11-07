"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/session";

/** Sends a signed-in person on to `next`: right after signing in or up, or when they open /entrar already in. */
export function useReturnAfterSignIn(next: string) {
  const session = useSession();
  const router = useRouter();
  useEffect(() => {
    if (session) router.replace(next);
  }, [session, next, router]);
}
