import { NextResponse, type NextRequest } from "next/server";
import { cacheMode, pageCacheHeaders } from "@/lib/cache";

/** Cache headers of each page (PRD-22, lib/cache.ts), from ENABLE_CACHE and CLOUDFLARE_ZONE_ID at runtime. Next keeps a Cache-Control
 *  that is already set, so these win over its own `private, no-cache` of dynamic pages. */
export function proxy(request: NextRequest) {
  const res = NextResponse.next();
  const mode = cacheMode(process.env);
  for (const [name, value] of Object.entries(
    pageCacheHeaders(request.nextUrl.pathname, request.method, mode),
  ))
    res.headers.set(name, value);
  return res;
}

// Pages only: not Next's assets, nor PostHog's proxy (/ingest, ADR-0015), nor files of public/ (anything with an
// extension: robots.txt, sitemap.xml, vendor/).
export const config = { matcher: ["/((?!_next/|api/|ingest/|.*\\.\\w+$).*)"] };
