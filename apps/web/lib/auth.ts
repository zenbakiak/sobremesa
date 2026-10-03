"use client";

import { useEffect, useState } from "react";
import type { User } from "@sobremesa/shared";
import { pb } from "./pb";

/** Current user (or null), re-rendering on login/logout. `undefined` until mounted. */
export function useUser() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  useEffect(() => {
    const store = pb().authStore;
    setUser(store.isValid ? (store.record as unknown as User) : null);
    return store.onChange(() => setUser(store.isValid ? (store.record as unknown as User) : null));
  }, []);
  return user;
}

export const isEditor = (u: User | null | undefined) => u?.role === "editor" || u?.role === "admin";
