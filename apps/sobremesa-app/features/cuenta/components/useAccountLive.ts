"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLive } from "@/lib/live";
import { type Account, accountQuery } from "../queries";
import { remoteChange } from "../remote";

/** Listens for changes to the person's own record made elsewhere (another tab, apps/web). `known` is the `updated`
 *  of the version the form shows; a newer one goes to `onFresh` when the form is clean, or flags it stale. */
export function useAccountLive(
  account: Account,
  known: string,
  isDirty: boolean,
  onFresh: (record: Account) => void,
) {
  const queryClient = useQueryClient();
  const [stale, setStale] = useState(false);
  useLive([{ collection: "users", topic: account.id }], (e) => {
    const record = { ...account, ...(e.record as Partial<Account>) };
    const action = remoteChange(record.updated, known, isDirty);
    if (action === "stale") setStale(true);
    if (action === "reset") {
      queryClient.setQueryData(accountQuery(account.id).queryKey, record);
      onFresh(record);
    }
  });
  return stale;
}
