"use client";

import { useRouter } from "next/navigation";
import { useLive, type LiveSub } from "@/lib/live";

/** Drop into a server-rendered page: re-renders it (router.refresh) when the subscribed records change. */
export default function LiveRefresh({ subs }: { subs: LiveSub[] }) {
  const router = useRouter();
  useLive(subs, () => router.refresh());
  return null;
}
