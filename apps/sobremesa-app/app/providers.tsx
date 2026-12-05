"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { PostHogIdentity } from "@/lib/session";

/** One QueryClient per browser session (per request on the server), so caches never leak between visitors. */
export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 60_000 } } }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      <PostHogIdentity />
      {children}
    </QueryClientProvider>
  );
}
