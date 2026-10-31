import PocketBase, { BaseAuthStore } from "pocketbase";

export const PB_URL = process.env.NEXT_PUBLIC_PB_URL ?? "http://127.0.0.1:8090";

/** Anonymous client for server components (public, published content only).
 *  PB_INTERNAL_URL is how the Next server reaches the API (e.g. http://server:8090 in Docker). */
export function serverPb() {
  const pb = new PocketBase(process.env.PB_INTERNAL_URL ?? PB_URL);
  pb.autoCancellation(false);
  return pb;
}

let browserPb: PocketBase | undefined;

/** Browser singleton; the session lives in localStorage (PocketBase LocalAuthStore). Where the browser denies
 *  localStorage (cookies blocked) building that store throws, so the session lives in memory instead: it is lost
 *  on reload, but every page still works. */
export function pb() {
  if (!browserPb) {
    try {
      browserPb = new PocketBase(PB_URL);
    } catch {
      browserPb = new PocketBase(PB_URL, new BaseAuthStore());
    }
  }
  return browserPb;
}

export function fileUrl(r: { collectionId: string; id: string }, name: string, thumb?: string) {
  return `${PB_URL}/api/files/${r.collectionId}/${r.id}/${encodeURIComponent(name)}${thumb ? `?thumb=${thumb}` : ""}`;
}
